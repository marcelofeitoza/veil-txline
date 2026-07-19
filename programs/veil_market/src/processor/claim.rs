use pinocchio::{
    error::ProgramError,
    sysvars::{clock::Clock, rent::Rent, Sysvar},
    AccountView, Address, ProgramResult,
};

use crate::{
    accounts::{require_distinct, require_owner, require_signer, require_writable},
    constants::VAULT_LEN,
    error::{arithmetic_error, VeilError},
    instruction::require_empty,
    math::tracked_remaining,
    pda::{verify_market, verify_position, verify_vault},
    state::{
        validate_vault, MarketMut, MarketStatus, MarketView, PositionMut, PositionState,
        PositionView,
    },
};

pub fn process(program_id: &Address, accounts: &mut [AccountView], data: &[u8]) -> ProgramResult {
    require_empty(data)?;
    let [recipient, market, vault, position] = accounts else {
        return Err(ProgramError::NotEnoughAccountKeys);
    };
    require_signer(recipient)?;
    require_writable(recipient)?;
    require_writable(market)?;
    require_writable(vault)?;
    require_writable(position)?;
    require_owner(market, program_id)?;
    require_owner(vault, program_id)?;
    require_owner(position, program_id)?;
    require_distinct(&[recipient, market, vault, position])?;

    let (
        authority,
        market_id,
        market_bump,
        vault_bump,
        fixed_stake,
        payout,
        total_locked,
        total_paid,
        total_refunded,
        swept,
        settlement_deadline,
    ) = {
        let market_data = market.try_borrow()?;
        let state = MarketView::load(&market_data)?;
        if state.status()? != MarketStatus::Claims {
            return Err(VeilError::WrongPhase.into());
        }
        (
            state.authority()?,
            state.market_id()?,
            state.bump()?,
            state.vault_bump()?,
            state.fixed_stake()?,
            state.payout_per_winner()?,
            state.total_locked()?,
            state.total_paid()?,
            state.total_refunded()?,
            state.swept_amount()?,
            state.settlement_deadline()?,
        )
    };
    if Clock::get()?.unix_timestamp >= settlement_deadline {
        return Err(VeilError::SettlementClosed.into());
    }
    if payout == 0 {
        return Err(VeilError::PayoutUnavailable.into());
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

    let (position_bump, commitment, funder, stored_recipient, stake) = {
        let position_data = position.try_borrow()?;
        let state = PositionView::load(&position_data)?;
        if state.state()? != PositionState::Revealed || state.market()? != *market.address() {
            return Err(VeilError::AlreadySettled.into());
        }
        (
            state.bump()?,
            state.commitment()?,
            state.funder()?,
            state.recipient()?,
            state.stake()?,
        )
    };
    if stored_recipient != *recipient.address() || stake != fixed_stake {
        return Err(VeilError::InvalidRecipient.into());
    }
    verify_position(
        position.address(),
        market.address(),
        &funder,
        &commitment,
        position_bump,
        program_id,
    )?;

    let remaining_before = tracked_remaining(total_locked, total_paid, total_refunded, swept)?;
    if payout > remaining_before {
        return Err(VeilError::VaultInsolvent.into());
    }
    let rent_reserve = Rent::get()?.try_minimum_balance(VAULT_LEN)?;
    let required_before = rent_reserve
        .checked_add(remaining_before)
        .ok_or_else(arithmetic_error)?;
    if vault.lamports() < required_before {
        return Err(VeilError::VaultInsolvent.into());
    }
    let new_total_paid = total_paid
        .checked_add(payout)
        .ok_or_else(arithmetic_error)?;
    let new_vault_lamports = vault
        .lamports()
        .checked_sub(payout)
        .ok_or_else(arithmetic_error)?;
    let new_recipient_lamports = recipient
        .lamports()
        .checked_add(payout)
        .ok_or_else(arithmetic_error)?;

    {
        let mut position_data = position.try_borrow_mut()?;
        let mut state = PositionMut::load(&mut position_data)?;
        if state.state()? != PositionState::Revealed {
            return Err(VeilError::AlreadySettled.into());
        }
        state.set_state(PositionState::Claimed)?;
    }
    {
        let mut market_data = market.try_borrow_mut()?;
        let mut state = MarketMut::load(&mut market_data)?;
        state.set_total_paid(new_total_paid)?;
    }
    vault.set_lamports(new_vault_lamports);
    recipient.set_lamports(new_recipient_lamports);
    Ok(())
}
