use pinocchio::{
    error::ProgramError,
    sysvars::{clock::Clock, Sysvar},
    AccountView, Address, ProgramResult,
};

use crate::{
    accounts::{require_distinct, require_owner, require_signer, require_writable},
    codec::{read_array, read_u8},
    commitment::compute_ticket_commitment,
    error::{arithmetic_error, VeilError},
    pda::{verify_market, verify_position},
    state::{MarketMut, MarketStatus, MarketView, PositionMut, PositionState, PositionView},
};

pub fn process(program_id: &Address, accounts: &mut [AccountView], data: &[u8]) -> ProgramResult {
    let [recipient, market, position] = accounts else {
        return Err(ProgramError::NotEnoughAccountKeys);
    };
    if data.len() != 33 {
        return Err(ProgramError::InvalidInstructionData);
    }
    let outcome = read_u8(data, 0).map_err(|_| ProgramError::InvalidInstructionData)?;
    let nonce: [u8; 32] = read_array(data, 1).map_err(|_| ProgramError::InvalidInstructionData)?;
    if outcome > 1 {
        return Err(ProgramError::InvalidInstructionData);
    }

    require_signer(recipient)?;
    require_writable(market)?;
    require_writable(position)?;
    require_owner(market, program_id)?;
    require_owner(position, program_id)?;
    require_distinct(&[recipient, market, position])?;

    let (authority, market_id, market_bump, fixed_stake, winning_outcome, reveal_deadline) = {
        let market_data = market.try_borrow()?;
        let state = MarketView::load(&market_data)?;
        if state.status()? != MarketStatus::Reveal {
            return Err(VeilError::WrongPhase.into());
        }
        (
            state.authority()?,
            state.market_id()?,
            state.bump()?,
            state.fixed_stake()?,
            state.winning_outcome()?,
            state.reveal_deadline()?,
        )
    };
    if Clock::get()?.unix_timestamp >= reveal_deadline {
        return Err(VeilError::RevealClosed.into());
    }
    if outcome != winning_outcome {
        return Err(VeilError::WrongOutcome.into());
    }
    verify_market(
        market.address(),
        &authority,
        market_id,
        market_bump,
        program_id,
    )?;

    let (position_bump, commitment, funder, stake) = {
        let position_data = position.try_borrow()?;
        let state = PositionView::load(&position_data)?;
        if state.state()? != PositionState::Committed || state.market()? != *market.address() {
            return Err(VeilError::AlreadySettled.into());
        }
        (
            state.bump()?,
            state.commitment()?,
            state.funder()?,
            state.stake()?,
        )
    };
    if stake != fixed_stake {
        return Err(ProgramError::InvalidAccountData);
    }
    verify_position(
        position.address(),
        market.address(),
        &funder,
        &commitment,
        position_bump,
        program_id,
    )?;
    let expected = compute_ticket_commitment(
        program_id,
        market.address(),
        outcome,
        fixed_stake,
        recipient.address(),
        &funder,
        &nonce,
    );
    if commitment != expected {
        return Err(VeilError::CommitmentMismatch.into());
    }

    {
        let mut position_data = position.try_borrow_mut()?;
        let mut state = PositionMut::load(&mut position_data)?;
        if state.state()? != PositionState::Committed {
            return Err(VeilError::AlreadySettled.into());
        }
        state.set_recipient(recipient.address())?;
        state.set_outcome(outcome)?;
        state.set_state(PositionState::Revealed)?;
    }
    {
        let mut market_data = market.try_borrow_mut()?;
        let mut state = MarketMut::load(&mut market_data)?;
        if state.status()? != MarketStatus::Reveal {
            return Err(VeilError::WrongPhase.into());
        }
        state.set_revealed_winners(
            state
                .revealed_winners()?
                .checked_add(1)
                .ok_or_else(arithmetic_error)?,
        )?;
    }
    Ok(())
}
