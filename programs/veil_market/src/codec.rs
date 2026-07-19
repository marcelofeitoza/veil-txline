use pinocchio::{error::ProgramError, Address};

use crate::error::{VeilError, VeilResult};

#[inline(always)]
fn bytes_at<const N: usize>(data: &[u8], offset: usize) -> VeilResult<[u8; N]> {
    let end = offset
        .checked_add(N)
        .ok_or_else(|| ProgramError::from(VeilError::ArithmeticOverflow))?;
    let source = data
        .get(offset..end)
        .ok_or(ProgramError::InvalidAccountData)?;
    let mut bytes = [0u8; N];
    bytes.copy_from_slice(source);
    Ok(bytes)
}

#[inline(always)]
pub fn read_u8(data: &[u8], offset: usize) -> VeilResult<u8> {
    data.get(offset)
        .copied()
        .ok_or(ProgramError::InvalidAccountData)
}

#[inline(always)]
pub fn read_u16(data: &[u8], offset: usize) -> VeilResult<u16> {
    Ok(u16::from_le_bytes(bytes_at(data, offset)?))
}

#[inline(always)]
pub fn read_u32(data: &[u8], offset: usize) -> VeilResult<u32> {
    Ok(u32::from_le_bytes(bytes_at(data, offset)?))
}

#[inline(always)]
pub fn read_i32(data: &[u8], offset: usize) -> VeilResult<i32> {
    Ok(i32::from_le_bytes(bytes_at(data, offset)?))
}

#[inline(always)]
pub fn read_u64(data: &[u8], offset: usize) -> VeilResult<u64> {
    Ok(u64::from_le_bytes(bytes_at(data, offset)?))
}

#[inline(always)]
pub fn read_i64(data: &[u8], offset: usize) -> VeilResult<i64> {
    Ok(i64::from_le_bytes(bytes_at(data, offset)?))
}

#[inline(always)]
pub fn read_array<const N: usize>(data: &[u8], offset: usize) -> VeilResult<[u8; N]> {
    bytes_at(data, offset)
}

#[inline(always)]
pub fn read_address(data: &[u8], offset: usize) -> VeilResult<Address> {
    Ok(Address::new_from_array(bytes_at(data, offset)?))
}

#[inline(always)]
fn write_bytes(data: &mut [u8], offset: usize, value: &[u8]) -> VeilResult {
    let end = offset
        .checked_add(value.len())
        .ok_or_else(|| ProgramError::from(VeilError::ArithmeticOverflow))?;
    let destination = data
        .get_mut(offset..end)
        .ok_or(ProgramError::AccountDataTooSmall)?;
    destination.copy_from_slice(value);
    Ok(())
}

#[inline(always)]
pub fn write_u8(data: &mut [u8], offset: usize, value: u8) -> VeilResult {
    let destination = data
        .get_mut(offset)
        .ok_or(ProgramError::AccountDataTooSmall)?;
    *destination = value;
    Ok(())
}

#[inline(always)]
pub fn write_u16(data: &mut [u8], offset: usize, value: u16) -> VeilResult {
    write_bytes(data, offset, &value.to_le_bytes())
}

#[inline(always)]
pub fn write_i32(data: &mut [u8], offset: usize, value: i32) -> VeilResult {
    write_bytes(data, offset, &value.to_le_bytes())
}

#[inline(always)]
pub fn write_u64(data: &mut [u8], offset: usize, value: u64) -> VeilResult {
    write_bytes(data, offset, &value.to_le_bytes())
}

#[inline(always)]
pub fn write_i64(data: &mut [u8], offset: usize, value: i64) -> VeilResult {
    write_bytes(data, offset, &value.to_le_bytes())
}

#[inline(always)]
pub fn write_array<const N: usize>(data: &mut [u8], offset: usize, value: &[u8; N]) -> VeilResult {
    write_bytes(data, offset, value)
}

#[inline(always)]
pub fn write_address(data: &mut [u8], offset: usize, value: &Address) -> VeilResult {
    write_bytes(data, offset, value.as_ref())
}

#[derive(Clone, Copy)]
pub struct Cursor<'a> {
    data: &'a [u8],
    offset: usize,
}

impl<'a> Cursor<'a> {
    pub const fn new(data: &'a [u8]) -> Self {
        Self { data, offset: 0 }
    }

    pub const fn offset(&self) -> usize {
        self.offset
    }

    pub const fn is_eof(&self) -> bool {
        self.offset == self.data.len()
    }

    pub fn read_u8(&mut self) -> VeilResult<u8> {
        let value = self
            .data
            .get(self.offset)
            .copied()
            .ok_or(ProgramError::InvalidInstructionData)?;
        self.offset = self
            .offset
            .checked_add(1)
            .ok_or_else(|| ProgramError::from(VeilError::ArithmeticOverflow))?;
        Ok(value)
    }

    pub fn read_u32(&mut self) -> VeilResult<u32> {
        Ok(u32::from_le_bytes(self.take_array()?))
    }

    pub fn read_i32(&mut self) -> VeilResult<i32> {
        Ok(i32::from_le_bytes(self.take_array()?))
    }

    pub fn read_u64(&mut self) -> VeilResult<u64> {
        Ok(u64::from_le_bytes(self.take_array()?))
    }

    pub fn read_i64(&mut self) -> VeilResult<i64> {
        Ok(i64::from_le_bytes(self.take_array()?))
    }

    pub fn take_array<const N: usize>(&mut self) -> VeilResult<[u8; N]> {
        let end = self
            .offset
            .checked_add(N)
            .ok_or_else(|| ProgramError::from(VeilError::ArithmeticOverflow))?;
        let source = self
            .data
            .get(self.offset..end)
            .ok_or(ProgramError::InvalidInstructionData)?;
        let mut bytes = [0u8; N];
        bytes.copy_from_slice(source);
        self.offset = end;
        Ok(bytes)
    }

    pub fn skip(&mut self, amount: usize) -> VeilResult {
        let end = self
            .offset
            .checked_add(amount)
            .ok_or_else(|| ProgramError::from(VeilError::ArithmeticOverflow))?;
        if end > self.data.len() {
            return Err(ProgramError::InvalidInstructionData);
        }
        self.offset = end;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cursor_rejects_truncation_without_panicking() {
        let mut cursor = Cursor::new(&[1, 2, 3]);
        assert_eq!(cursor.read_u32(), Err(ProgramError::InvalidInstructionData));
        assert_eq!(cursor.offset(), 0);
    }

    #[test]
    fn fixed_codec_round_trips() {
        let mut data = [0u8; 64];
        write_u64(&mut data, 3, u64::MAX - 9).unwrap();
        write_i64(&mut data, 21, -42).unwrap();
        assert_eq!(read_u64(&data, 3).unwrap(), u64::MAX - 9);
        assert_eq!(read_i64(&data, 21).unwrap(), -42);
    }
}
