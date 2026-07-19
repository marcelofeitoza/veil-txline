use pinocchio::error::ProgramError;

use crate::{
    codec::{read_u8, write_u8},
    constants::{ACCOUNT_MAGIC, LAYOUT_VERSION, VAULT_LEN},
    error::VeilResult,
};

const KIND: u8 = 3;

pub fn initialize_vault(data: &mut [u8], bump: u8) -> VeilResult {
    if data.len() != VAULT_LEN {
        return Err(ProgramError::AccountDataTooSmall);
    }
    data.fill(0);
    data.get_mut(0..4)
        .ok_or(ProgramError::AccountDataTooSmall)?
        .copy_from_slice(&ACCOUNT_MAGIC);
    write_u8(data, 4, KIND)?;
    write_u8(data, 5, LAYOUT_VERSION)?;
    write_u8(data, 6, bump)
}

pub fn validate_vault(data: &[u8], expected_bump: u8) -> VeilResult {
    if data.len() != VAULT_LEN
        || data.get(0..4) != Some(ACCOUNT_MAGIC.as_slice())
        || read_u8(data, 4)? != KIND
        || read_u8(data, 5)? != LAYOUT_VERSION
        || read_u8(data, 6)? != expected_bump
        || read_u8(data, 7)? != 0
    {
        return Err(ProgramError::InvalidAccountData);
    }
    Ok(())
}
