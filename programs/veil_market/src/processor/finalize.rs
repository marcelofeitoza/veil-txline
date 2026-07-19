use pinocchio::{
    error::ProgramError,
    sysvars::{clock::Clock, Sysvar},
    AccountView, Address, ProgramResult,
};

use crate::{
    accounts::{require_owner, require_writable},
    error::VeilError,
    instruction::require_empty,
    math::checked_payout,
    pda::verify_market,
    state::{MarketMut, MarketStatus, MarketView},
};

pub fn process(program_id: &Address, accounts: &mut [AccountView], data: &[u8]) -> ProgramResult {
    require_empty(data)?;
    let [market] = accounts else {
        return Err(ProgramError::NotEnoughAccountKeys);
    };
    require_writable(market)?;
    require_owner(market, program_id)?;

    let (authority, market_id, bump, reveal_deadline, settlement_duration) = {
        let market_data = market.try_borrow()?;
        let state = MarketView::load(&market_data)?;
        if state.status()? != MarketStatus::Reveal {
            return Err(VeilError::WrongPhase.into());
        }
        (
            state.authority()?,
            state.market_id()?,
            state.bump()?,
            state.reveal_deadline()?,
            state.settlement_duration()?,
        )
    };
    verify_market(market.address(), &authority, market_id, bump, program_id)?;
    let now = Clock::get()?.unix_timestamp;
    if now < reveal_deadline {
        return Err(VeilError::SettlementNotReady.into());
    }
    let settlement_deadline = now
        .checked_add(settlement_duration)
        .ok_or(VeilError::ArithmeticOverflow)?;

    let mut market_data = market.try_borrow_mut()?;
    let mut state = MarketMut::load(&mut market_data)?;
    if state.status()? != MarketStatus::Reveal {
        return Err(VeilError::AlreadySettled.into());
    }
    state.set_settlement_deadline(settlement_deadline)?;
    let winners = state.revealed_winners()?;
    if winners == 0 {
        state.set_payout_per_winner(0)?;
        state.set_status(MarketStatus::Refunds)
    } else {
        let (payout, _) = checked_payout(state.total_locked()?, winners)?;
        state.set_payout_per_winner(payout)?;
        state.set_status(MarketStatus::Claims)
    }
}
