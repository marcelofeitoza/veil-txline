use pinocchio::error::ProgramError;

use crate::{constants::ABI_VERSION, error::VeilResult};

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u8)]
pub enum Opcode {
    InitializeMarket = 0,
    CommitPosition = 1,
    ResolveMarket = 2,
    RevealWinner = 3,
    FinalizeSettlement = 4,
    Claim = 5,
    CancelMarket = 6,
    Refund = 7,
    Sweep = 8,
}

impl TryFrom<u8> for Opcode {
    type Error = ProgramError;

    fn try_from(value: u8) -> Result<Self, Self::Error> {
        match value {
            0 => Ok(Self::InitializeMarket),
            1 => Ok(Self::CommitPosition),
            2 => Ok(Self::ResolveMarket),
            3 => Ok(Self::RevealWinner),
            4 => Ok(Self::FinalizeSettlement),
            5 => Ok(Self::Claim),
            6 => Ok(Self::CancelMarket),
            7 => Ok(Self::Refund),
            8 => Ok(Self::Sweep),
            _ => Err(ProgramError::InvalidInstructionData),
        }
    }
}

pub fn parse_header(data: &[u8]) -> VeilResult<(Opcode, &[u8])> {
    let [version, opcode, rest @ ..] = data else {
        return Err(ProgramError::InvalidInstructionData);
    };
    if *version != ABI_VERSION {
        return Err(ProgramError::InvalidInstructionData);
    }
    Ok((Opcode::try_from(*opcode)?, rest))
}

#[inline(always)]
pub fn require_empty(data: &[u8]) -> VeilResult {
    if data.is_empty() {
        Ok(())
    } else {
        Err(ProgramError::InvalidInstructionData)
    }
}
