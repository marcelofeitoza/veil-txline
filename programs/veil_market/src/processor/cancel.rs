use pinocchio::{
    error::ProgramError,
    sysvars::{clock::Clock, Sysvar},
    AccountView, Address, ProgramResult,
};

use crate::{
    accounts::{require_owner, require_writable},
    error::VeilError,
    instruction::require_empty,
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

    let (authority, market_id, bump, resolution_deadline, settlement_duration) = {
        let market_data = market.try_borrow()?;
        let state = MarketView::load(&market_data)?;
        if state.status()? != MarketStatus::Open {
            return Err(VeilError::WrongPhase.into());
        }
        (
            state.authority()?,
            state.market_id()?,
            state.bump()?,
            state.resolution_deadline()?,
            state.settlement_duration()?,
        )
    };
    verify_market(market.address(), &authority, market_id, bump, program_id)?;
    let now = Clock::get()?.unix_timestamp;
    if now < resolution_deadline {
        return Err(VeilError::ResolutionWindow.into());
    }
    let refund_deadline = now
        .checked_add(settlement_duration)
        .ok_or(VeilError::ArithmeticOverflow)?;

    let mut market_data = market.try_borrow_mut()?;
    let mut state = MarketMut::load(&mut market_data)?;
    if state.status()? != MarketStatus::Open {
        return Err(VeilError::AlreadySettled.into());
    }
    state.set_settlement_deadline(refund_deadline)?;
    state.set_status(MarketStatus::Refunds)
}
