use pinocchio::{
    cpi::{Seed, Signer},
    error::ProgramError,
    sysvars::{clock::Clock, Sysvar},
    AccountView, Address, ProgramResult,
};

use crate::{
    accounts::{
        require_address, require_distinct, require_executable, require_readonly, require_signer,
        require_writable,
    },
    codec::Cursor,
    constants::{
        MARKET_LEN, MARKET_SEED, MIN_LIVE_REVEAL_DURATION_SECONDS,
        MIN_LIVE_SETTLEMENT_DURATION_SECONDS, MIN_REPLAY_REVEAL_DURATION_SECONDS,
        MIN_REPLAY_SETTLEMENT_DURATION_SECONDS, VAULT_LEN, VAULT_SEED,
    },
    error::VeilError,
    pda::{find_market, find_vault},
    state::{initialize_vault, MarketInit, MarketMode, MarketMut},
};

pub fn process(program_id: &Address, accounts: &mut [AccountView], data: &[u8]) -> ProgramResult {
    let [authority, market, vault, system_program] = accounts else {
        return Err(ProgramError::NotEnoughAccountKeys);
    };

    require_signer(authority)?;
    require_writable(authority)?;
    require_writable(market)?;
    require_writable(vault)?;
    require_address(system_program, &pinocchio_system::ID)
        .map_err(|_| ProgramError::from(VeilError::InvalidSystemProgram))?;
    require_executable(system_program)?;
    require_readonly(system_program)?;
    require_distinct(&[authority, market, vault, system_program])?;

    if !market.owned_by(&pinocchio_system::ID)
        || !vault.owned_by(&pinocchio_system::ID)
        || !market.is_data_empty()
        || !vault.is_data_empty()
        || market.executable()
        || vault.executable()
    {
        return Err(ProgramError::AccountAlreadyInitialized);
    }

    let mut cursor = Cursor::new(data);
    let market_id = cursor.read_u64()?;
    let fixture_id = cursor.read_i64()?;
    let fixed_stake = cursor.read_u64()?;
    let commit_deadline = cursor.read_i64()?;
    let resolution_deadline = cursor.read_i64()?;
    let reveal_duration = cursor.read_i64()?;
    let settlement_duration = cursor.read_i64()?;
    let replay_proof_timestamp_ms = cursor.read_i64()?;
    let mode = MarketMode::try_from(cursor.read_u8()?)?;
    let sweep_recipient = Address::new_from_array(cursor.take_array()?);
    if !cursor.is_eof() {
        return Err(ProgramError::InvalidInstructionData);
    }

    let now = Clock::get()?.unix_timestamp;
    let mode_is_valid = match mode {
        MarketMode::Live => {
            replay_proof_timestamp_ms == 0
                && reveal_duration >= MIN_LIVE_REVEAL_DURATION_SECONDS
                && settlement_duration >= MIN_LIVE_SETTLEMENT_DURATION_SECONDS
        }
        MarketMode::HistoricalReplay => {
            replay_proof_timestamp_ms > 0
                && reveal_duration >= MIN_REPLAY_REVEAL_DURATION_SECONDS
                && settlement_duration >= MIN_REPLAY_SETTLEMENT_DURATION_SECONDS
        }
    };
    if fixture_id <= 0
        || fixed_stake == 0
        || commit_deadline <= now
        || resolution_deadline <= commit_deadline
        || !mode_is_valid
        || sweep_recipient == Address::default()
    {
        return Err(VeilError::InvalidMarketConfig.into());
    }
    resolution_deadline
        .checked_add(reveal_duration)
        .and_then(|value| value.checked_add(settlement_duration))
        .ok_or(VeilError::ArithmeticOverflow)?;

    let (market_address, market_bump) = find_market(authority.address(), market_id, program_id)?;
    if market.address() != &market_address {
        return Err(VeilError::InvalidPda.into());
    }
    let (vault_address, vault_bump) = find_vault(market.address(), program_id)?;
    if vault.address() != &vault_address {
        return Err(VeilError::InvalidPda.into());
    }
    if &sweep_recipient == market.address() || &sweep_recipient == vault.address() {
        return Err(VeilError::InvalidMarketConfig.into());
    }

    let market_id_bytes = market_id.to_le_bytes();
    let market_bump_bytes = [market_bump];
    let market_seeds = [
        Seed::from(MARKET_SEED),
        Seed::from(authority.address().as_ref()),
        Seed::from(&market_id_bytes),
        Seed::from(&market_bump_bytes),
    ];
    let market_signer = Signer::from(&market_seeds);
    pinocchio_system::create_account_with_minimum_balance_signed(
        market,
        MARKET_LEN,
        program_id,
        authority,
        None,
        &[market_signer],
    )?;

    let vault_bump_bytes = [vault_bump];
    let vault_seeds = [
        Seed::from(VAULT_SEED),
        Seed::from(market.address().as_ref()),
        Seed::from(&vault_bump_bytes),
    ];
    let vault_signer = Signer::from(&vault_seeds);
    pinocchio_system::create_account_with_minimum_balance_signed(
        vault,
        VAULT_LEN,
        program_id,
        authority,
        None,
        &[vault_signer],
    )?;

    {
        let mut market_data = market.try_borrow_mut()?;
        MarketMut::initialize(
            &mut market_data,
            &MarketInit {
                bump: market_bump,
                vault_bump,
                authority: authority.address(),
                sweep_recipient: &sweep_recipient,
                market_id,
                fixture_id,
                fixed_stake,
                commit_deadline,
                resolution_deadline,
                reveal_duration,
                settlement_duration,
                replay_proof_timestamp_ms,
                mode,
            },
        )?;
    }
    {
        let mut vault_data = vault.try_borrow_mut()?;
        initialize_vault(&mut vault_data, vault_bump)?;
    }
    Ok(())
}
