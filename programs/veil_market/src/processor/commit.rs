use pinocchio::{
    cpi::{Seed, Signer},
    error::ProgramError,
    sysvars::{clock::Clock, Sysvar},
    AccountView, Address, ProgramResult,
};
use pinocchio_system::instructions::Transfer;

use crate::{
    accounts::{
        require_address, require_distinct, require_executable, require_owner, require_readonly,
        require_signer, require_writable,
    },
    codec::read_array,
    constants::{POSITION_LEN, POSITION_SEED},
    error::{arithmetic_error, VeilError},
    pda::{find_position, verify_market, verify_vault},
    state::{validate_vault, MarketMut, MarketStatus, MarketView, PositionMut},
};

pub fn process(program_id: &Address, accounts: &mut [AccountView], data: &[u8]) -> ProgramResult {
    let [funder, market, vault, position, system_program] = accounts else {
        return Err(ProgramError::NotEnoughAccountKeys);
    };
    if data.len() != 32 {
        return Err(ProgramError::InvalidInstructionData);
    }
    let commitment: [u8; 32] =
        read_array(data, 0).map_err(|_| ProgramError::InvalidInstructionData)?;

    require_signer(funder)?;
    require_writable(funder)?;
    require_writable(market)?;
    require_writable(vault)?;
    require_writable(position)?;
    require_address(system_program, &pinocchio_system::ID)
        .map_err(|_| ProgramError::from(VeilError::InvalidSystemProgram))?;
    require_executable(system_program)?;
    require_readonly(system_program)?;
    require_owner(market, program_id)?;
    require_owner(vault, program_id)?;
    require_distinct(&[funder, market, vault, position, system_program])?;

    if !position.owned_by(&pinocchio_system::ID)
        || !position.is_data_empty()
        || position.executable()
    {
        return Err(ProgramError::AccountAlreadyInitialized);
    }

    let (authority, market_id, market_bump, vault_bump, stake, commit_deadline) = {
        let market_data = market.try_borrow()?;
        let state = MarketView::load(&market_data)?;
        if state.status()? != MarketStatus::Open {
            return Err(VeilError::WrongPhase.into());
        }
        (
            state.authority()?,
            state.market_id()?,
            state.bump()?,
            state.vault_bump()?,
            state.fixed_stake()?,
            state.commit_deadline()?,
        )
    };
    if Clock::get()?.unix_timestamp >= commit_deadline {
        return Err(VeilError::CommitClosed.into());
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

    let (position_address, position_bump) =
        find_position(market.address(), funder.address(), &commitment, program_id)?;
    if position.address() != &position_address {
        return Err(VeilError::InvalidPda.into());
    }

    let position_bump_bytes = [position_bump];
    let position_seeds = [
        Seed::from(POSITION_SEED),
        Seed::from(market.address().as_ref()),
        Seed::from(funder.address().as_ref()),
        Seed::from(&commitment),
        Seed::from(&position_bump_bytes),
    ];
    let position_signer = Signer::from(&position_seeds);
    pinocchio_system::create_account_with_minimum_balance_signed(
        position,
        POSITION_LEN,
        program_id,
        funder,
        None,
        &[position_signer],
    )?;

    Transfer {
        from: funder,
        to: vault,
        lamports: stake,
    }
    .invoke()?;

    {
        let mut position_data = position.try_borrow_mut()?;
        PositionMut::initialize(
            &mut position_data,
            position_bump,
            market.address(),
            &commitment,
            funder.address(),
            stake,
        )?;
    }
    {
        let mut market_data = market.try_borrow_mut()?;
        let mut state = MarketMut::load(&mut market_data)?;
        if state.status()? != MarketStatus::Open {
            return Err(VeilError::WrongPhase.into());
        }
        state.set_total_positions(
            state
                .total_positions()?
                .checked_add(1)
                .ok_or_else(arithmetic_error)?,
        )?;
        state.set_total_locked(
            state
                .total_locked()?
                .checked_add(stake)
                .ok_or_else(arithmetic_error)?,
        )?;
    }
    Ok(())
}
