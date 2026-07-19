use alloc::vec::Vec;
use pinocchio::{
    cpi::{get_return_data, invoke},
    error::ProgramError,
    instruction::{InstructionAccount, InstructionView},
    AccountView, ProgramResult,
};

use crate::{
    codec::Cursor,
    constants::{
        FINAL_SCORE_PERIOD, MAX_PROOF_NODES, MAX_TXLINE_INPUT_LEN, MILLIS_PER_DAY, SCORE_0_KEY,
        SCORE_1_KEY, TXLINE_DEVNET_ID, VALIDATE_STAT_V2_DISCRIMINATOR,
    },
    error::{VeilError, VeilResult},
};

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct ValidatedScores {
    pub fixture_id: i64,
    pub proof_timestamp_ms: i64,
    pub epoch_day: u16,
    pub score_0: i32,
    pub score_1: i32,
}

fn skip_proof(cursor: &mut Cursor<'_>) -> VeilResult {
    let count = cursor.read_u32()?;
    if count > MAX_PROOF_NODES {
        return Err(VeilError::InvalidProof.into());
    }
    for _ in 0..count {
        cursor.skip(32)?;
        match cursor.read_u8()? {
            0 | 1 => {}
            _ => return Err(VeilError::InvalidProof.into()),
        }
    }
    Ok(())
}

pub fn parse_validation_input(
    payload: &[u8],
    expected_fixture_id: i64,
) -> VeilResult<ValidatedScores> {
    if payload.is_empty() || payload.len() > MAX_TXLINE_INPUT_LEN {
        return Err(ProgramError::InvalidInstructionData);
    }

    let mut cursor = Cursor::new(payload);
    let proof_timestamp_ms = cursor.read_i64()?;
    let fixture_id = cursor.read_i64()?;
    let update_count = cursor.read_i32()?;
    let min_timestamp = cursor.read_i64()?;
    let max_timestamp = cursor.read_i64()?;
    cursor.skip(32)?; // fixture_summary.events_sub_tree_root
    skip_proof(&mut cursor)?;
    skip_proof(&mut cursor)?;
    cursor.skip(32)?; // event_stat_root

    let stat_count = cursor.read_u32()?;
    if stat_count != 2 {
        return Err(VeilError::InvalidProof.into());
    }

    let key_0 = cursor.read_u32()?;
    let score_0 = cursor.read_i32()?;
    let period_0 = cursor.read_i32()?;
    skip_proof(&mut cursor)?;

    let key_1 = cursor.read_u32()?;
    let score_1 = cursor.read_i32()?;
    let period_1 = cursor.read_i32()?;
    skip_proof(&mut cursor)?;

    if !cursor.is_eof()
        || fixture_id != expected_fixture_id
        || proof_timestamp_ms != min_timestamp
        || proof_timestamp_ms < 0
        || update_count <= 0
        || min_timestamp > max_timestamp
        || key_0 != SCORE_0_KEY
        || key_1 != SCORE_1_KEY
        || period_0 != FINAL_SCORE_PERIOD
        || period_1 != FINAL_SCORE_PERIOD
        || score_0 < 0
        || score_1 < 0
    {
        return Err(VeilError::InvalidProof.into());
    }

    let epoch_day_i64 = proof_timestamp_ms / MILLIS_PER_DAY;
    let epoch_day = u16::try_from(epoch_day_i64).map_err(|_| VeilError::InvalidProof)?;

    Ok(ValidatedScores {
        fixture_id,
        proof_timestamp_ms,
        epoch_day,
        score_0,
        score_1,
    })
}

pub fn build_validate_stat_v2_data(payload: &[u8], score_delta: i32) -> VeilResult<Vec<u8>> {
    let capacity = payload
        .len()
        .checked_add(26)
        .ok_or(VeilError::ArithmeticOverflow)?;
    let mut data = Vec::new();
    data.try_reserve_exact(capacity)
        .map_err(|_| ProgramError::InvalidInstructionData)?;
    data.extend_from_slice(&VALIDATE_STAT_V2_DISCRIMINATOR);
    data.extend_from_slice(payload);
    data.extend_from_slice(&[
        0, 0, 0, 0, // geometric_targets = []
        0, // distance_predicate = None
        1, 0, 0, 0, // discrete_predicates length = 1
        1, // StatPredicate::Binary
        0, // index_a
        1, // index_b
        1, // BinaryExpression::Subtract
    ]);
    data.extend_from_slice(&score_delta.to_le_bytes());
    data.push(2); // Comparison::EqualTo
    Ok(data)
}

pub fn validate_with_txline(
    daily_root: &AccountView,
    payload: &[u8],
    scores: &ValidatedScores,
) -> ProgramResult {
    let score_delta = scores
        .score_0
        .checked_sub(scores.score_1)
        .ok_or(VeilError::InvalidProof)?;
    let data = build_validate_stat_v2_data(payload, score_delta)?;
    let metas = [InstructionAccount::readonly(daily_root.address())];
    let instruction = InstructionView {
        program_id: &TXLINE_DEVNET_ID,
        accounts: &metas,
        data: &data,
    };

    invoke(&instruction, &[daily_root])?;

    let returned = get_return_data().ok_or(VeilError::MissingReturnData)?;
    if returned.program_id() != &TXLINE_DEVNET_ID {
        return Err(VeilError::WrongReturnProgram.into());
    }
    match returned.as_slice() {
        [1] => Ok(()),
        [0] => Err(VeilError::TxLineRejected.into()),
        _ => Err(VeilError::MalformedReturnData.into()),
    }
}

#[cfg(test)]
mod tests {
    use alloc::vec;

    use super::*;

    fn push_proof(target: &mut Vec<u8>, nodes: &[[u8; 33]]) {
        target.extend_from_slice(&(nodes.len() as u32).to_le_bytes());
        for node in nodes {
            target.extend_from_slice(node);
        }
    }

    fn valid_payload() -> Vec<u8> {
        let timestamp = 1_700_000_000_000i64;
        let fixture = 42i64;
        let mut payload = vec![];
        payload.extend_from_slice(&timestamp.to_le_bytes());
        payload.extend_from_slice(&fixture.to_le_bytes());
        payload.extend_from_slice(&1i32.to_le_bytes());
        payload.extend_from_slice(&timestamp.to_le_bytes());
        payload.extend_from_slice(&timestamp.to_le_bytes());
        payload.extend_from_slice(&[7; 32]);
        push_proof(&mut payload, &[]);
        push_proof(&mut payload, &[]);
        payload.extend_from_slice(&[8; 32]);
        payload.extend_from_slice(&2u32.to_le_bytes());
        payload.extend_from_slice(&SCORE_0_KEY.to_le_bytes());
        payload.extend_from_slice(&2i32.to_le_bytes());
        payload.extend_from_slice(&FINAL_SCORE_PERIOD.to_le_bytes());
        push_proof(&mut payload, &[]);
        payload.extend_from_slice(&SCORE_1_KEY.to_le_bytes());
        payload.extend_from_slice(&1i32.to_le_bytes());
        payload.extend_from_slice(&FINAL_SCORE_PERIOD.to_le_bytes());
        push_proof(&mut payload, &[]);
        payload
    }

    #[test]
    fn parses_exact_two_score_payload() {
        let parsed = parse_validation_input(&valid_payload(), 42).unwrap();
        assert_eq!(parsed.score_0, 2);
        assert_eq!(parsed.score_1, 1);
        assert_eq!(parsed.epoch_day, 19_675);
    }

    #[test]
    fn every_truncation_is_rejected() {
        let payload = valid_payload();
        for length in 0..payload.len() {
            assert!(parse_validation_input(&payload[..length], 42).is_err());
        }
    }

    #[test]
    fn rejects_trailing_bytes_and_wrong_fixture() {
        let mut payload = valid_payload();
        assert!(parse_validation_input(&payload, 7).is_err());
        payload.push(0);
        assert!(parse_validation_input(&payload, 42).is_err());
    }

    #[test]
    fn strategy_bytes_are_canonical() {
        let data = build_validate_stat_v2_data(&[9, 8], -3).unwrap();
        assert_eq!(&data[..8], &VALIDATE_STAT_V2_DISCRIMINATOR);
        assert_eq!(&data[8..10], &[9, 8]);
        assert_eq!(data.len(), 28);
        assert_eq!(
            &data[data.len() - 5..data.len() - 1],
            &(-3i32).to_le_bytes()
        );
        assert_eq!(data[data.len() - 1], 2);
    }
}
