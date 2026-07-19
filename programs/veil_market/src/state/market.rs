use pinocchio::{error::ProgramError, Address};

use crate::{
    codec::{
        read_address, read_i32, read_i64, read_u16, read_u64, read_u8, write_address, write_i32,
        write_i64, write_u16, write_u64, write_u8,
    },
    constants::{ACCOUNT_MAGIC, LAYOUT_VERSION, MARKET_LEN, UNSET_OUTCOME},
    error::{VeilError, VeilResult},
};

const KIND: u8 = 1;
const AUTHORITY: usize = 8;
const SWEEP_RECIPIENT: usize = 40;
const MARKET_ID: usize = 72;
const FIXTURE_ID: usize = 80;
const FIXED_STAKE: usize = 88;
const COMMIT_DEADLINE: usize = 96;
const RESOLUTION_DEADLINE: usize = 104;
const REVEAL_DURATION: usize = 112;
const SETTLEMENT_DURATION: usize = 120;
const REPLAY_PROOF_TS: usize = 128;
const RESOLVED_AT: usize = 136;
const PROOF_TS: usize = 144;
const REVEAL_DEADLINE: usize = 152;
const SETTLEMENT_DEADLINE: usize = 160;
const TOTAL_POSITIONS: usize = 168;
const TOTAL_LOCKED: usize = 176;
const REVEALED_WINNERS: usize = 184;
const PAYOUT_PER_WINNER: usize = 192;
const TOTAL_PAID: usize = 200;
const TOTAL_REFUNDED: usize = 208;
const SWEPT_AMOUNT: usize = 216;
const SCORE_0: usize = 224;
const SCORE_1: usize = 228;
const WINNING_OUTCOME: usize = 232;
const MODE: usize = 233;
const VAULT_BUMP: usize = 234;
const DAILY_ROOT: usize = 236;
const EPOCH_DAY: usize = 268;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u8)]
pub enum MarketStatus {
    Open = 0,
    Reveal = 1,
    Claims = 2,
    Refunds = 3,
    Closed = 4,
}

impl TryFrom<u8> for MarketStatus {
    type Error = ProgramError;

    fn try_from(value: u8) -> Result<Self, Self::Error> {
        match value {
            0 => Ok(Self::Open),
            1 => Ok(Self::Reveal),
            2 => Ok(Self::Claims),
            3 => Ok(Self::Refunds),
            4 => Ok(Self::Closed),
            _ => Err(ProgramError::InvalidAccountData),
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u8)]
pub enum MarketMode {
    Live = 0,
    HistoricalReplay = 1,
}

impl TryFrom<u8> for MarketMode {
    type Error = ProgramError;

    fn try_from(value: u8) -> Result<Self, Self::Error> {
        match value {
            0 => Ok(Self::Live),
            1 => Ok(Self::HistoricalReplay),
            _ => Err(VeilError::InvalidMode.into()),
        }
    }
}

pub struct MarketInit<'a> {
    pub bump: u8,
    pub vault_bump: u8,
    pub authority: &'a Address,
    pub sweep_recipient: &'a Address,
    pub market_id: u64,
    pub fixture_id: i64,
    pub fixed_stake: u64,
    pub commit_deadline: i64,
    pub resolution_deadline: i64,
    pub reveal_duration: i64,
    pub settlement_duration: i64,
    pub replay_proof_timestamp_ms: i64,
    pub mode: MarketMode,
}

fn validate_header(data: &[u8]) -> VeilResult {
    if data.len() != MARKET_LEN {
        return Err(ProgramError::InvalidAccountData);
    }
    if data.get(0..4) != Some(ACCOUNT_MAGIC.as_slice())
        || read_u8(data, 4)? != KIND
        || read_u8(data, 5)? != LAYOUT_VERSION
        || read_u8(data, 235)? != 0
        || read_u8(data, 270)? != 0
        || read_u8(data, 271)? != 0
    {
        return Err(ProgramError::InvalidAccountData);
    }
    MarketStatus::try_from(read_u8(data, 7)?)?;
    MarketMode::try_from(read_u8(data, MODE)?)?;
    Ok(())
}

pub struct MarketView<'a> {
    data: &'a [u8],
}

impl<'a> MarketView<'a> {
    pub fn load(data: &'a [u8]) -> VeilResult<Self> {
        validate_header(data)?;
        Ok(Self { data })
    }

    pub fn bump(&self) -> VeilResult<u8> {
        read_u8(self.data, 6)
    }
    pub fn status(&self) -> VeilResult<MarketStatus> {
        MarketStatus::try_from(read_u8(self.data, 7)?)
    }
    pub fn authority(&self) -> VeilResult<Address> {
        read_address(self.data, AUTHORITY)
    }
    pub fn sweep_recipient(&self) -> VeilResult<Address> {
        read_address(self.data, SWEEP_RECIPIENT)
    }
    pub fn market_id(&self) -> VeilResult<u64> {
        read_u64(self.data, MARKET_ID)
    }
    pub fn fixture_id(&self) -> VeilResult<i64> {
        read_i64(self.data, FIXTURE_ID)
    }
    pub fn fixed_stake(&self) -> VeilResult<u64> {
        read_u64(self.data, FIXED_STAKE)
    }
    pub fn commit_deadline(&self) -> VeilResult<i64> {
        read_i64(self.data, COMMIT_DEADLINE)
    }
    pub fn resolution_deadline(&self) -> VeilResult<i64> {
        read_i64(self.data, RESOLUTION_DEADLINE)
    }
    pub fn reveal_duration(&self) -> VeilResult<i64> {
        read_i64(self.data, REVEAL_DURATION)
    }
    pub fn settlement_duration(&self) -> VeilResult<i64> {
        read_i64(self.data, SETTLEMENT_DURATION)
    }
    pub fn replay_proof_timestamp_ms(&self) -> VeilResult<i64> {
        read_i64(self.data, REPLAY_PROOF_TS)
    }
    pub fn resolved_at(&self) -> VeilResult<i64> {
        read_i64(self.data, RESOLVED_AT)
    }
    pub fn proof_timestamp_ms(&self) -> VeilResult<i64> {
        read_i64(self.data, PROOF_TS)
    }
    pub fn reveal_deadline(&self) -> VeilResult<i64> {
        read_i64(self.data, REVEAL_DEADLINE)
    }
    pub fn settlement_deadline(&self) -> VeilResult<i64> {
        read_i64(self.data, SETTLEMENT_DEADLINE)
    }
    pub fn total_positions(&self) -> VeilResult<u64> {
        read_u64(self.data, TOTAL_POSITIONS)
    }
    pub fn total_locked(&self) -> VeilResult<u64> {
        read_u64(self.data, TOTAL_LOCKED)
    }
    pub fn revealed_winners(&self) -> VeilResult<u64> {
        read_u64(self.data, REVEALED_WINNERS)
    }
    pub fn payout_per_winner(&self) -> VeilResult<u64> {
        read_u64(self.data, PAYOUT_PER_WINNER)
    }
    pub fn total_paid(&self) -> VeilResult<u64> {
        read_u64(self.data, TOTAL_PAID)
    }
    pub fn total_refunded(&self) -> VeilResult<u64> {
        read_u64(self.data, TOTAL_REFUNDED)
    }
    pub fn swept_amount(&self) -> VeilResult<u64> {
        read_u64(self.data, SWEPT_AMOUNT)
    }
    pub fn score_0(&self) -> VeilResult<i32> {
        read_i32(self.data, SCORE_0)
    }
    pub fn score_1(&self) -> VeilResult<i32> {
        read_i32(self.data, SCORE_1)
    }
    pub fn winning_outcome(&self) -> VeilResult<u8> {
        read_u8(self.data, WINNING_OUTCOME)
    }
    pub fn mode(&self) -> VeilResult<MarketMode> {
        MarketMode::try_from(read_u8(self.data, MODE)?)
    }
    pub fn vault_bump(&self) -> VeilResult<u8> {
        read_u8(self.data, VAULT_BUMP)
    }
    pub fn daily_root(&self) -> VeilResult<Address> {
        read_address(self.data, DAILY_ROOT)
    }
    pub fn epoch_day(&self) -> VeilResult<u16> {
        read_u16(self.data, EPOCH_DAY)
    }
}

pub struct MarketMut<'a> {
    data: &'a mut [u8],
}

impl<'a> MarketMut<'a> {
    pub fn load(data: &'a mut [u8]) -> VeilResult<Self> {
        validate_header(data)?;
        Ok(Self { data })
    }

    pub fn initialize(data: &'a mut [u8], init: &MarketInit<'_>) -> VeilResult<Self> {
        if data.len() != MARKET_LEN {
            return Err(ProgramError::AccountDataTooSmall);
        }
        data.fill(0);
        data.get_mut(0..4)
            .ok_or(ProgramError::AccountDataTooSmall)?
            .copy_from_slice(&ACCOUNT_MAGIC);
        write_u8(data, 4, KIND)?;
        write_u8(data, 5, LAYOUT_VERSION)?;
        write_u8(data, 6, init.bump)?;
        write_u8(data, 7, MarketStatus::Open as u8)?;
        write_address(data, AUTHORITY, init.authority)?;
        write_address(data, SWEEP_RECIPIENT, init.sweep_recipient)?;
        write_u64(data, MARKET_ID, init.market_id)?;
        write_i64(data, FIXTURE_ID, init.fixture_id)?;
        write_u64(data, FIXED_STAKE, init.fixed_stake)?;
        write_i64(data, COMMIT_DEADLINE, init.commit_deadline)?;
        write_i64(data, RESOLUTION_DEADLINE, init.resolution_deadline)?;
        write_i64(data, REVEAL_DURATION, init.reveal_duration)?;
        write_i64(data, SETTLEMENT_DURATION, init.settlement_duration)?;
        write_i64(data, REPLAY_PROOF_TS, init.replay_proof_timestamp_ms)?;
        write_u8(data, WINNING_OUTCOME, UNSET_OUTCOME)?;
        write_u8(data, MODE, init.mode as u8)?;
        write_u8(data, VAULT_BUMP, init.vault_bump)?;
        Self::load(data)
    }

    fn view(&self) -> VeilResult<MarketView<'_>> {
        MarketView::load(self.data)
    }
    pub fn status(&self) -> VeilResult<MarketStatus> {
        self.view()?.status()
    }
    pub fn fixture_id(&self) -> VeilResult<i64> {
        self.view()?.fixture_id()
    }
    pub fn fixed_stake(&self) -> VeilResult<u64> {
        self.view()?.fixed_stake()
    }
    pub fn commit_deadline(&self) -> VeilResult<i64> {
        self.view()?.commit_deadline()
    }
    pub fn resolution_deadline(&self) -> VeilResult<i64> {
        self.view()?.resolution_deadline()
    }
    pub fn reveal_duration(&self) -> VeilResult<i64> {
        self.view()?.reveal_duration()
    }
    pub fn settlement_duration(&self) -> VeilResult<i64> {
        self.view()?.settlement_duration()
    }
    pub fn replay_proof_timestamp_ms(&self) -> VeilResult<i64> {
        self.view()?.replay_proof_timestamp_ms()
    }
    pub fn reveal_deadline(&self) -> VeilResult<i64> {
        self.view()?.reveal_deadline()
    }
    pub fn settlement_deadline(&self) -> VeilResult<i64> {
        self.view()?.settlement_deadline()
    }
    pub fn total_positions(&self) -> VeilResult<u64> {
        self.view()?.total_positions()
    }
    pub fn total_locked(&self) -> VeilResult<u64> {
        self.view()?.total_locked()
    }
    pub fn revealed_winners(&self) -> VeilResult<u64> {
        self.view()?.revealed_winners()
    }
    pub fn payout_per_winner(&self) -> VeilResult<u64> {
        self.view()?.payout_per_winner()
    }
    pub fn total_paid(&self) -> VeilResult<u64> {
        self.view()?.total_paid()
    }
    pub fn total_refunded(&self) -> VeilResult<u64> {
        self.view()?.total_refunded()
    }
    pub fn swept_amount(&self) -> VeilResult<u64> {
        self.view()?.swept_amount()
    }
    pub fn winning_outcome(&self) -> VeilResult<u8> {
        self.view()?.winning_outcome()
    }
    pub fn mode(&self) -> VeilResult<MarketMode> {
        self.view()?.mode()
    }
    pub fn vault_bump(&self) -> VeilResult<u8> {
        self.view()?.vault_bump()
    }

    pub fn set_status(&mut self, value: MarketStatus) -> VeilResult {
        write_u8(self.data, 7, value as u8)
    }
    pub fn set_resolved_at(&mut self, value: i64) -> VeilResult {
        write_i64(self.data, RESOLVED_AT, value)
    }
    pub fn set_proof_timestamp_ms(&mut self, value: i64) -> VeilResult {
        write_i64(self.data, PROOF_TS, value)
    }
    pub fn set_reveal_deadline(&mut self, value: i64) -> VeilResult {
        write_i64(self.data, REVEAL_DEADLINE, value)
    }
    pub fn set_settlement_deadline(&mut self, value: i64) -> VeilResult {
        write_i64(self.data, SETTLEMENT_DEADLINE, value)
    }
    pub fn set_total_positions(&mut self, value: u64) -> VeilResult {
        write_u64(self.data, TOTAL_POSITIONS, value)
    }
    pub fn set_total_locked(&mut self, value: u64) -> VeilResult {
        write_u64(self.data, TOTAL_LOCKED, value)
    }
    pub fn set_revealed_winners(&mut self, value: u64) -> VeilResult {
        write_u64(self.data, REVEALED_WINNERS, value)
    }
    pub fn set_payout_per_winner(&mut self, value: u64) -> VeilResult {
        write_u64(self.data, PAYOUT_PER_WINNER, value)
    }
    pub fn set_total_paid(&mut self, value: u64) -> VeilResult {
        write_u64(self.data, TOTAL_PAID, value)
    }
    pub fn set_total_refunded(&mut self, value: u64) -> VeilResult {
        write_u64(self.data, TOTAL_REFUNDED, value)
    }
    pub fn set_swept_amount(&mut self, value: u64) -> VeilResult {
        write_u64(self.data, SWEPT_AMOUNT, value)
    }
    pub fn set_score_0(&mut self, value: i32) -> VeilResult {
        write_i32(self.data, SCORE_0, value)
    }
    pub fn set_score_1(&mut self, value: i32) -> VeilResult {
        write_i32(self.data, SCORE_1, value)
    }
    pub fn set_winning_outcome(&mut self, value: u8) -> VeilResult {
        write_u8(self.data, WINNING_OUTCOME, value)
    }
    pub fn set_daily_root(&mut self, value: &Address) -> VeilResult {
        write_address(self.data, DAILY_ROOT, value)
    }
    pub fn set_epoch_day(&mut self, value: u16) -> VeilResult {
        write_u16(self.data, EPOCH_DAY, value)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn layout_round_trip() {
        let mut bytes = [0u8; MARKET_LEN];
        let authority = Address::new_from_array([1; 32]);
        let sweep = Address::new_from_array([2; 32]);
        let init = MarketInit {
            bump: 3,
            vault_bump: 4,
            authority: &authority,
            sweep_recipient: &sweep,
            market_id: 5,
            fixture_id: 6,
            fixed_stake: 7,
            commit_deadline: 8,
            resolution_deadline: 9,
            reveal_duration: 10,
            settlement_duration: 11,
            replay_proof_timestamp_ms: 0,
            mode: MarketMode::Live,
        };
        MarketMut::initialize(&mut bytes, &init).unwrap();
        let market = MarketView::load(&bytes).unwrap();
        assert_eq!(market.authority().unwrap(), authority);
        assert_eq!(market.fixture_id().unwrap(), 6);
        assert_eq!(market.winning_outcome().unwrap(), UNSET_OUTCOME);
    }
}
