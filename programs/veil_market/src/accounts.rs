use pinocchio::{error::ProgramError, AccountView, Address};

use crate::error::{VeilError, VeilResult};

#[inline(always)]
pub fn require_signer(account: &AccountView) -> VeilResult {
    if account.is_signer() {
        Ok(())
    } else {
        Err(ProgramError::MissingRequiredSignature)
    }
}

#[inline(always)]
pub fn require_writable(account: &AccountView) -> VeilResult {
    if account.is_writable() {
        Ok(())
    } else {
        Err(ProgramError::InvalidArgument)
    }
}

#[inline(always)]
pub fn require_readonly(account: &AccountView) -> VeilResult {
    if account.is_writable() {
        Err(ProgramError::InvalidArgument)
    } else {
        Ok(())
    }
}

#[inline(always)]
pub fn require_owner(account: &AccountView, owner: &Address) -> VeilResult {
    if account.owned_by(owner) {
        Ok(())
    } else {
        Err(ProgramError::InvalidAccountOwner)
    }
}

#[inline(always)]
pub fn require_address(account: &AccountView, address: &Address) -> VeilResult {
    if account.address() == address {
        Ok(())
    } else {
        Err(VeilError::InvalidAccount.into())
    }
}

#[inline(always)]
pub fn require_executable(account: &AccountView) -> VeilResult {
    if account.executable() {
        Ok(())
    } else {
        Err(ProgramError::IncorrectProgramId)
    }
}

pub fn require_distinct(accounts: &[&AccountView]) -> VeilResult {
    for (index, left) in accounts.iter().enumerate() {
        for right in accounts.iter().skip(index + 1) {
            if left.address() == right.address() {
                return Err(VeilError::AccountAlias.into());
            }
        }
    }
    Ok(())
}
