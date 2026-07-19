use pinocchio::{error::ProgramError, Address};

use crate::{
    codec::{
        read_address, read_array, read_u64, read_u8, write_address, write_array, write_u64,
        write_u8,
    },
    constants::{ACCOUNT_MAGIC, LAYOUT_VERSION, POSITION_LEN, UNSET_OUTCOME},
    error::VeilResult,
};

const KIND: u8 = 2;
const MARKET: usize = 8;
const COMMITMENT: usize = 40;
const FUNDER: usize = 72;
const RECIPIENT: usize = 104;
const STAKE: usize = 136;
const OUTCOME: usize = 144;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u8)]
pub enum PositionState {
    Committed = 0,
    Revealed = 1,
    Claimed = 2,
    Refunded = 3,
}

impl TryFrom<u8> for PositionState {
    type Error = ProgramError;

    fn try_from(value: u8) -> Result<Self, Self::Error> {
        match value {
            0 => Ok(Self::Committed),
            1 => Ok(Self::Revealed),
            2 => Ok(Self::Claimed),
            3 => Ok(Self::Refunded),
            _ => Err(ProgramError::InvalidAccountData),
        }
    }
}

fn validate_header(data: &[u8]) -> VeilResult {
    if data.len() != POSITION_LEN
        || data.get(0..4) != Some(ACCOUNT_MAGIC.as_slice())
        || read_u8(data, 4)? != KIND
        || read_u8(data, 5)? != LAYOUT_VERSION
        || data
            .get(145..152)
            .ok_or(ProgramError::InvalidAccountData)?
            .iter()
            .any(|byte| *byte != 0)
    {
        return Err(ProgramError::InvalidAccountData);
    }
    PositionState::try_from(read_u8(data, 7)?)?;
    Ok(())
}

pub struct PositionView<'a> {
    data: &'a [u8],
}

impl<'a> PositionView<'a> {
    pub fn load(data: &'a [u8]) -> VeilResult<Self> {
        validate_header(data)?;
        Ok(Self { data })
    }

    pub fn bump(&self) -> VeilResult<u8> {
        read_u8(self.data, 6)
    }
    pub fn state(&self) -> VeilResult<PositionState> {
        PositionState::try_from(read_u8(self.data, 7)?)
    }
    pub fn market(&self) -> VeilResult<Address> {
        read_address(self.data, MARKET)
    }
    pub fn commitment(&self) -> VeilResult<[u8; 32]> {
        read_array(self.data, COMMITMENT)
    }
    pub fn funder(&self) -> VeilResult<Address> {
        read_address(self.data, FUNDER)
    }
    pub fn recipient(&self) -> VeilResult<Address> {
        read_address(self.data, RECIPIENT)
    }
    pub fn stake(&self) -> VeilResult<u64> {
        read_u64(self.data, STAKE)
    }
    pub fn outcome(&self) -> VeilResult<u8> {
        read_u8(self.data, OUTCOME)
    }
}

pub struct PositionMut<'a> {
    data: &'a mut [u8],
}

impl<'a> PositionMut<'a> {
    pub fn load(data: &'a mut [u8]) -> VeilResult<Self> {
        validate_header(data)?;
        Ok(Self { data })
    }

    pub fn initialize(
        data: &'a mut [u8],
        bump: u8,
        market: &Address,
        commitment: &[u8; 32],
        funder: &Address,
        stake: u64,
    ) -> VeilResult<Self> {
        if data.len() != POSITION_LEN {
            return Err(ProgramError::AccountDataTooSmall);
        }
        data.fill(0);
        data.get_mut(0..4)
            .ok_or(ProgramError::AccountDataTooSmall)?
            .copy_from_slice(&ACCOUNT_MAGIC);
        write_u8(data, 4, KIND)?;
        write_u8(data, 5, LAYOUT_VERSION)?;
        write_u8(data, 6, bump)?;
        write_u8(data, 7, PositionState::Committed as u8)?;
        write_address(data, MARKET, market)?;
        write_array(data, COMMITMENT, commitment)?;
        write_address(data, FUNDER, funder)?;
        write_u64(data, STAKE, stake)?;
        write_u8(data, OUTCOME, UNSET_OUTCOME)?;
        Self::load(data)
    }

    fn view(&self) -> VeilResult<PositionView<'_>> {
        PositionView::load(self.data)
    }
    pub fn bump(&self) -> VeilResult<u8> {
        self.view()?.bump()
    }
    pub fn state(&self) -> VeilResult<PositionState> {
        self.view()?.state()
    }
    pub fn market(&self) -> VeilResult<Address> {
        self.view()?.market()
    }
    pub fn commitment(&self) -> VeilResult<[u8; 32]> {
        self.view()?.commitment()
    }
    pub fn funder(&self) -> VeilResult<Address> {
        self.view()?.funder()
    }
    pub fn recipient(&self) -> VeilResult<Address> {
        self.view()?.recipient()
    }
    pub fn stake(&self) -> VeilResult<u64> {
        self.view()?.stake()
    }
    pub fn set_state(&mut self, value: PositionState) -> VeilResult {
        write_u8(self.data, 7, value as u8)
    }
    pub fn set_recipient(&mut self, value: &Address) -> VeilResult {
        write_address(self.data, RECIPIENT, value)
    }
    pub fn set_outcome(&mut self, value: u8) -> VeilResult {
        write_u8(self.data, OUTCOME, value)
    }
}
