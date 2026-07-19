use pinocchio::{
    error::ProgramError,
    sysvars::{clock::Clock, Sysvar},
    AccountView, Address, ProgramResult,
};

use crate::{
    accounts::{
        require_address, require_distinct, require_executable, require_owner, require_readonly,
        require_writable,
    },
    constants::TXLINE_DEVNET_ID,
    error::VeilError,
    pda::{verify_market, verify_txline_root},
    state::{MarketMode, MarketMut, MarketStatus, MarketView},
    txline::{parse_validation_input, validate_with_txline},
};

pub fn process(program_id: &Address, accounts: &mut [AccountView], data: &[u8]) -> ProgramResult {
    let [market, daily_root, txline_program] = accounts else {
        return Err(ProgramError::NotEnoughAccountKeys);
    };
    let Some((&root_bump, payload)) = data.split_first() else {
        return Err(ProgramError::InvalidInstructionData);
    };

    require_writable(market)?;
    require_owner(market, program_id)?;
    require_readonly(daily_root)?;
    require_owner(daily_root, &TXLINE_DEVNET_ID)?;
    require_readonly(txline_program)?;
    require_address(txline_program, &TXLINE_DEVNET_ID)
        .map_err(|_| ProgramError::from(VeilError::InvalidTxLineProgram))?;
    require_executable(txline_program)?;
    require_distinct(&[market, daily_root, txline_program])?;
    if daily_root.executable() || daily_root.is_data_empty() {
        return Err(VeilError::InvalidRoot.into());
    }

    let (
        authority,
        market_id,
        market_bump,
        fixture_id,
        commit_deadline,
        resolution_deadline,
        reveal_duration,
        mode,
        replay_proof_timestamp_ms,
    ) = {
        let market_data = market.try_borrow()?;
        let state = MarketView::load(&market_data)?;
        if state.status()? != MarketStatus::Open {
            return Err(VeilError::WrongPhase.into());
        }
        (
            state.authority()?,
            state.market_id()?,
            state.bump()?,
            state.fixture_id()?,
            state.commit_deadline()?,
            state.resolution_deadline()?,
            state.reveal_duration()?,
            state.mode()?,
            state.replay_proof_timestamp_ms()?,
        )
    };
    verify_market(
        market.address(),
        &authority,
        market_id,
        market_bump,
        program_id,
    )?;

    let now = Clock::get()?.unix_timestamp;
    if now < commit_deadline || now >= resolution_deadline {
        return Err(VeilError::ResolutionWindow.into());
    }

    let scores = parse_validation_input(payload, fixture_id)?;
    match mode {
        MarketMode::Live => {
            let commit_ms = commit_deadline
                .checked_mul(1_000)
                .ok_or(VeilError::ArithmeticOverflow)?;
            if scores.proof_timestamp_ms < commit_ms {
                return Err(VeilError::InvalidProof.into());
            }
        }
        MarketMode::HistoricalReplay => {
            if scores.proof_timestamp_ms != replay_proof_timestamp_ms {
                return Err(VeilError::InvalidProof.into());
            }
        }
    }

    verify_txline_root(
        daily_root.address(),
        scores.epoch_day,
        root_bump,
        &TXLINE_DEVNET_ID,
    )?;

    validate_with_txline(daily_root, payload, &scores)?;

    let reveal_deadline = now
        .checked_add(reveal_duration)
        .ok_or(VeilError::ArithmeticOverflow)?;
    let winning_outcome = u8::from(scores.score_0 > scores.score_1);

    let mut market_data = market.try_borrow_mut()?;
    let mut state = MarketMut::load(&mut market_data)?;
    if state.status()? != MarketStatus::Open {
        return Err(VeilError::AlreadySettled.into());
    }
    state.set_resolved_at(now)?;
    state.set_proof_timestamp_ms(scores.proof_timestamp_ms)?;
    state.set_reveal_deadline(reveal_deadline)?;
    state.set_score_0(scores.score_0)?;
    state.set_score_1(scores.score_1)?;
    state.set_winning_outcome(winning_outcome)?;
    state.set_daily_root(daily_root.address())?;
    state.set_epoch_day(scores.epoch_day)?;
    state.set_status(MarketStatus::Reveal)
}
