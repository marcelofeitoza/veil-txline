use pinocchio::{error::ProgramError, Address};

use crate::{
    constants::{MARKET_SEED, POSITION_SEED, TXLINE_ROOT_SEED, VAULT_SEED},
    error::{VeilError, VeilResult},
};

fn pda_error<T>(_: T) -> ProgramError {
    VeilError::InvalidPda.into()
}

pub fn find_market(
    authority: &Address,
    market_id: u64,
    program_id: &Address,
) -> VeilResult<(Address, u8)> {
    let id = market_id.to_le_bytes();
    Address::try_find_program_address(&[MARKET_SEED, authority.as_ref(), &id], program_id)
        .ok_or_else(|| VeilError::InvalidPda.into())
}

pub fn verify_market(
    address: &Address,
    authority: &Address,
    market_id: u64,
    bump: u8,
    program_id: &Address,
) -> VeilResult {
    let id = market_id.to_le_bytes();
    let bump_bytes = [bump];
    let expected = Address::create_program_address(
        &[MARKET_SEED, authority.as_ref(), &id, &bump_bytes],
        program_id,
    )
    .map_err(pda_error)?;
    if &expected == address {
        Ok(())
    } else {
        Err(VeilError::InvalidPda.into())
    }
}

pub fn find_vault(market: &Address, program_id: &Address) -> VeilResult<(Address, u8)> {
    Address::try_find_program_address(&[VAULT_SEED, market.as_ref()], program_id)
        .ok_or_else(|| VeilError::InvalidPda.into())
}

pub fn verify_vault(
    address: &Address,
    market: &Address,
    bump: u8,
    program_id: &Address,
) -> VeilResult {
    let bump_bytes = [bump];
    let expected =
        Address::create_program_address(&[VAULT_SEED, market.as_ref(), &bump_bytes], program_id)
            .map_err(pda_error)?;
    if &expected == address {
        Ok(())
    } else {
        Err(VeilError::InvalidPda.into())
    }
}

pub fn find_position(
    market: &Address,
    funder: &Address,
    commitment: &[u8; 32],
    program_id: &Address,
) -> VeilResult<(Address, u8)> {
    Address::try_find_program_address(
        &[POSITION_SEED, market.as_ref(), funder.as_ref(), commitment],
        program_id,
    )
    .ok_or_else(|| VeilError::InvalidPda.into())
}

pub fn verify_position(
    address: &Address,
    market: &Address,
    funder: &Address,
    commitment: &[u8; 32],
    bump: u8,
    program_id: &Address,
) -> VeilResult {
    let bump_bytes = [bump];
    let expected = Address::create_program_address(
        &[
            POSITION_SEED,
            market.as_ref(),
            funder.as_ref(),
            commitment,
            &bump_bytes,
        ],
        program_id,
    )
    .map_err(pda_error)?;
    if &expected == address {
        Ok(())
    } else {
        Err(VeilError::InvalidPda.into())
    }
}

pub fn verify_txline_root(
    address: &Address,
    epoch_day: u16,
    bump: u8,
    txline_program: &Address,
) -> VeilResult {
    let epoch_day_bytes = epoch_day.to_le_bytes();
    let bump_bytes = [bump];
    let expected = Address::create_program_address(
        &[TXLINE_ROOT_SEED, &epoch_day_bytes, &bump_bytes],
        txline_program,
    )
    .map_err(pda_error)?;
    if &expected == address {
        Ok(())
    } else {
        Err(VeilError::InvalidRoot.into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn funder_changes_position_address() {
        let program = Address::new_from_array([7; 32]);
        let market = Address::new_from_array([8; 32]);
        let commitment = [9; 32];
        let first = find_position(
            &market,
            &Address::new_from_array([10; 32]),
            &commitment,
            &program,
        )
        .unwrap();
        let second = find_position(
            &market,
            &Address::new_from_array([11; 32]),
            &commitment,
            &program,
        )
        .unwrap();
        assert_ne!(first.0, second.0);
    }
}
