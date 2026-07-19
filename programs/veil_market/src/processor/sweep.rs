use pinocchio::{
    error::ProgramError,
    sysvars::{clock::Clock, rent::Rent, Sysvar},
    AccountView, Address, ProgramResult,
};

use crate::{
    accounts::{require_distinct, require_owner, require_writable},
    constants::VAULT_LEN,
    error::{arithmetic_error, VeilError},
    instruction::require_empty,
    math::tracked_remaining,
    pda::{verify_market, verify_vault},
    state::{validate_vault, MarketMut, MarketStatus, MarketView},
};

pub fn process(program_id: &Address, accounts: &mut [AccountView], data: &[u8]) -> ProgramResult {
    require_empty(data)?;
    let [market, vault, sweep_recipient] = accounts else {
        return Err(ProgramError::NotEnoughAccountKeys);
    };
    require_writable(market)?;
    require_writable(vault)?;
    require_writable(sweep_recipient)?;
    require_owner(market, program_id)?;
    require_owner(vault, program_id)?;
    require_distinct(&[market, vault, sweep_recipient])?;

    let (
        authority,
        market_id,
        market_bump,
        vault_bump,
        expected_sweep_recipient,
        status,
        total_locked,
        total_paid,
        total_refunded,
        swept,
        settlement_deadline,
    ) = {
        let market_data = market.try_borrow()?;
        let state = MarketView::load(&market_data)?;
        (
            state.authority()?,
            state.market_id()?,
            state.bump()?,
            state.vault_bump()?,
            state.sweep_recipient()?,
            state.status()?,
            state.total_locked()?,
            state.total_paid()?,
            state.total_refunded()?,
            state.swept_amount()?,
            state.settlement_deadline()?,
        )
    };
    if expected_sweep_recipient != *sweep_recipient.address() {
        return Err(VeilError::InvalidRecipient.into());
    }
    if !matches!(status, MarketStatus::Claims | MarketStatus::Refunds) {
        return Err(VeilError::WrongPhase.into());
    }
    if settlement_deadline <= 0 || Clock::get()?.unix_timestamp < settlement_deadline {
        return Err(VeilError::SweepNotReady.into());
    }
    verify_market(
        market.address(),
        &authority,
        market_id,
        market_bump,
        program_id,
    )?;
    verify_vault(vault.address(), market.address(), vault_bump, program_id)?;
    {
        let vault_data = vault.try_borrow()?;
        validate_vault(&vault_data, vault_bump)?;
    }

    let remaining = tracked_remaining(total_locked, total_paid, total_refunded, swept)?;
    let rent_reserve = Rent::get()?.try_minimum_balance(VAULT_LEN)?;
    let required_before = rent_reserve
        .checked_add(remaining)
        .ok_or_else(arithmetic_error)?;
    if vault.lamports() < required_before {
        return Err(VeilError::VaultInsolvent.into());
    }
    let new_vault_lamports = vault
        .lamports()
        .checked_sub(remaining)
        .ok_or_else(arithmetic_error)?;
    let new_recipient_lamports = sweep_recipient
        .lamports()
        .checked_add(remaining)
        .ok_or_else(arithmetic_error)?;

    {
        let mut market_data = market.try_borrow_mut()?;
        let mut state = MarketMut::load(&mut market_data)?;
        state.set_swept_amount(swept.checked_add(remaining).ok_or_else(arithmetic_error)?)?;
        state.set_status(MarketStatus::Closed)?;
    }
    vault.set_lamports(new_vault_lamports);
    sweep_recipient.set_lamports(new_recipient_lamports);
    Ok(())
}
