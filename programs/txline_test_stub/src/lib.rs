#![cfg_attr(any(target_os = "solana", target_arch = "bpf"), no_std)]

use pinocchio::{cpi::set_return_data, error::ProgramError, AccountView, Address, ProgramResult};

const VALIDATE_STAT_V2_DISCRIMINATOR: [u8; 8] = [208, 215, 194, 214, 241, 71, 246, 178];
const MAX_VALIDATION_INPUT_LEN: usize = 903;
const MIN_VALIDATION_INPUT_LEN: usize = 144;
const MAX_PROOF_NODES: u32 = 24;
const SCORE_0_KEY: u32 = 1;
const SCORE_1_KEY: u32 = 2;
const FINAL_SCORE_PERIOD: i32 = 100;
const STRATEGY_LEN: usize = 18;
const STRATEGY_PREFIX: [u8; 13] = [
    0, 0, 0, 0, // geometric_targets = []
    0, // distance_predicate = None
    1, 0, 0, 0, // discrete_predicates length = 1
    1, // StatPredicate::Binary
    0, // index_a = 0
    1, // index_b = 1
    1, // BinaryExpression::Subtract
];

struct Cursor<'a> {
    data: &'a [u8],
    offset: usize,
}

impl<'a> Cursor<'a> {
    const fn new(data: &'a [u8]) -> Self {
        Self { data, offset: 0 }
    }

    const fn is_eof(&self) -> bool {
        self.offset == self.data.len()
    }

    fn take<const N: usize>(&mut self) -> Result<[u8; N], ProgramError> {
        let end = self
            .offset
            .checked_add(N)
            .ok_or(ProgramError::InvalidInstructionData)?;
        let source = self
            .data
            .get(self.offset..end)
            .ok_or(ProgramError::InvalidInstructionData)?;
        let mut value = [0u8; N];
        value.copy_from_slice(source);
        self.offset = end;
        Ok(value)
    }

    fn read_u8(&mut self) -> Result<u8, ProgramError> {
        Ok(self.take::<1>()?[0])
    }

    fn read_u32(&mut self) -> Result<u32, ProgramError> {
        Ok(u32::from_le_bytes(self.take()?))
    }

    fn read_i32(&mut self) -> Result<i32, ProgramError> {
        Ok(i32::from_le_bytes(self.take()?))
    }

    fn read_i64(&mut self) -> Result<i64, ProgramError> {
        Ok(i64::from_le_bytes(self.take()?))
    }

    fn skip(&mut self, len: usize) -> Result<(), ProgramError> {
        let end = self
            .offset
            .checked_add(len)
            .ok_or(ProgramError::InvalidInstructionData)?;
        if end > self.data.len() {
            return Err(ProgramError::InvalidInstructionData);
        }
        self.offset = end;
        Ok(())
    }
}

fn skip_proof(cursor: &mut Cursor<'_>) -> Result<(), ProgramError> {
    let count = cursor.read_u32()?;
    if count > MAX_PROOF_NODES {
        return Err(ProgramError::InvalidInstructionData);
    }
    for _ in 0..count {
        cursor.skip(32)?;
        match cursor.read_u8()? {
            0 | 1 => {}
            _ => return Err(ProgramError::InvalidInstructionData),
        }
    }
    Ok(())
}

fn parse_validation_input(payload: &[u8]) -> Result<(i32, i32), ProgramError> {
    if payload.len() < MIN_VALIDATION_INPUT_LEN || payload.len() > MAX_VALIDATION_INPUT_LEN {
        return Err(ProgramError::InvalidInstructionData);
    }

    let mut cursor = Cursor::new(payload);
    let proof_timestamp_ms = cursor.read_i64()?;
    let _fixture_id = cursor.read_i64()?;
    let update_count = cursor.read_i32()?;
    let min_timestamp = cursor.read_i64()?;
    let max_timestamp = cursor.read_i64()?;
    cursor.skip(32)?; // fixture_summary.events_sub_tree_root
    skip_proof(&mut cursor)?;
    skip_proof(&mut cursor)?;
    cursor.skip(32)?; // event_stat_root

    if cursor.read_u32()? != 2 {
        return Err(ProgramError::InvalidInstructionData);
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
        return Err(ProgramError::InvalidInstructionData);
    }

    Ok((score_0, score_1))
}

fn parse_validate_stat_v2(data: &[u8]) -> Result<(i32, i32), ProgramError> {
    if data.get(..8) != Some(VALIDATE_STAT_V2_DISCRIMINATOR.as_slice()) {
        return Err(ProgramError::InvalidInstructionData);
    }
    let strategy_start = data
        .len()
        .checked_sub(STRATEGY_LEN)
        .ok_or(ProgramError::InvalidInstructionData)?;
    let payload = data
        .get(8..strategy_start)
        .ok_or(ProgramError::InvalidInstructionData)?;
    let strategy = data
        .get(strategy_start..)
        .ok_or(ProgramError::InvalidInstructionData)?;
    if strategy.get(..13) != Some(STRATEGY_PREFIX.as_slice()) || strategy.get(17) != Some(&2) {
        return Err(ProgramError::InvalidInstructionData);
    }

    let (score_0, score_1) = parse_validation_input(payload)?;
    let expected_delta = score_0
        .checked_sub(score_1)
        .ok_or(ProgramError::InvalidInstructionData)?;
    if strategy.get(13..17) != Some(expected_delta.to_le_bytes().as_slice()) {
        return Err(ProgramError::InvalidInstructionData);
    }
    Ok((score_0, score_1))
}

#[cfg(feature = "bpf-entrypoint")]
mod entrypoint {
    pinocchio::program_entrypoint!(crate::process_instruction, 2);
    pinocchio::default_allocator!();
    pinocchio::nostd_panic_handler!();
}

/// Test-only ABI double. The first daily-root data byte controls its response:
/// 0 => Borsh false, 1 => Borsh true, 2 => missing return data, 3 => malformed.
pub fn process_instruction(
    _program_id: &Address,
    accounts: &mut [AccountView],
    data: &[u8],
) -> ProgramResult {
    let [daily_root] = accounts else {
        return Err(ProgramError::NotEnoughAccountKeys);
    };
    // Strictly parse the bounded V2 envelope while intentionally leaving Merkle
    // verification to TxLINE. This remains an ABI double, not a proof verifier.
    parse_validate_stat_v2(data)?;
    let root_data = daily_root.try_borrow()?;
    match root_data.first().copied() {
        Some(0) => set_return_data(&[0]),
        Some(1) => set_return_data(&[1]),
        Some(2) => {}
        Some(3) => set_return_data(&[2, 3]),
        _ => return Err(ProgramError::InvalidAccountData),
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn range(start: u8) -> [u8; 32] {
        let mut value = [0u8; 32];
        for (index, byte) in value.iter_mut().enumerate() {
            *byte = start.wrapping_add(index as u8);
        }
        value
    }

    fn push_proof(target: &mut Vec<u8>, nodes: &[(u8, bool)]) {
        target.extend_from_slice(&(nodes.len() as u32).to_le_bytes());
        for (start, is_right_sibling) in nodes {
            target.extend_from_slice(&range(*start));
            target.push(u8::from(*is_right_sibling));
        }
    }

    fn golden_payload() -> Vec<u8> {
        let proof_timestamp_ms = 1_700_000_000_000i64;
        let mut payload = Vec::new();
        payload.extend_from_slice(&proof_timestamp_ms.to_le_bytes());
        payload.extend_from_slice(&42i64.to_le_bytes());
        payload.extend_from_slice(&2i32.to_le_bytes());
        payload.extend_from_slice(&proof_timestamp_ms.to_le_bytes());
        payload.extend_from_slice(&1_700_000_299_999i64.to_le_bytes());
        payload.extend_from_slice(&range(0x00));
        push_proof(&mut payload, &[(0x20, false)]);
        push_proof(&mut payload, &[(0x40, true), (0x60, false)]);
        payload.extend_from_slice(&range(0x80));
        payload.extend_from_slice(&2u32.to_le_bytes());
        payload.extend_from_slice(&SCORE_0_KEY.to_le_bytes());
        payload.extend_from_slice(&2i32.to_le_bytes());
        payload.extend_from_slice(&FINAL_SCORE_PERIOD.to_le_bytes());
        push_proof(&mut payload, &[(0xa0, true)]);
        payload.extend_from_slice(&SCORE_1_KEY.to_le_bytes());
        payload.extend_from_slice(&1i32.to_le_bytes());
        payload.extend_from_slice(&FINAL_SCORE_PERIOD.to_le_bytes());
        push_proof(&mut payload, &[(0xc0, false), (0xe0, true)]);
        payload
    }

    fn instruction(payload: &[u8], score_delta: i32) -> Vec<u8> {
        let mut data = Vec::new();
        data.extend_from_slice(&VALIDATE_STAT_V2_DISCRIMINATOR);
        data.extend_from_slice(payload);
        data.extend_from_slice(&STRATEGY_PREFIX);
        data.extend_from_slice(&score_delta.to_le_bytes());
        data.push(2);
        data
    }

    #[test]
    fn parses_the_variable_proof_golden_vector() {
        let payload = golden_payload();
        assert_eq!(payload.len(), 342);
        assert_eq!(
            parse_validate_stat_v2(&instruction(&payload, 1)),
            Ok((2, 1))
        );
    }

    #[test]
    fn rejects_every_truncation_and_trailing_data() {
        let data = instruction(&golden_payload(), 1);
        for length in 0..data.len() {
            assert!(parse_validate_stat_v2(&data[..length]).is_err());
        }
        let mut trailing = data;
        trailing.push(0);
        assert!(parse_validate_stat_v2(&trailing).is_err());
    }

    #[test]
    fn rejects_non_borsh_directions_excess_depth_and_wrong_delta() {
        let mut bad_direction = golden_payload();
        bad_direction[104] = 2;
        assert!(parse_validate_stat_v2(&instruction(&bad_direction, 1)).is_err());

        let mut excessive_depth = golden_payload();
        excessive_depth[68..72].copy_from_slice(&25u32.to_le_bytes());
        assert!(parse_validate_stat_v2(&instruction(&excessive_depth, 1)).is_err());

        assert!(parse_validate_stat_v2(&instruction(&golden_payload(), -1)).is_err());
    }
}
