#![cfg_attr(any(target_os = "solana", target_arch = "bpf"), no_std)]

extern crate alloc;

use pinocchio::{address::declare_id, error::ProgramError, AccountView, Address, ProgramResult};

pub mod accounts;
pub mod codec;
pub mod commitment;
pub mod constants;
pub mod error;
pub mod instruction;
pub mod math;
pub mod pda;
pub mod processor;
pub mod state;
pub mod txline;

declare_id!("2mxftMTNPopkLUYq61Ri2YkQTZURdmbnQwU9F48sjbqJ");

#[cfg(feature = "bpf-entrypoint")]
mod entrypoint {
    pinocchio::program_entrypoint!(crate::process_instruction, 16);
    pinocchio::default_allocator!();
    pinocchio::nostd_panic_handler!();
}

#[inline(never)]
pub fn process_instruction(
    program_id: &Address,
    accounts: &mut [AccountView],
    instruction_data: &[u8],
) -> ProgramResult {
    if program_id != &ID {
        return Err(ProgramError::IncorrectProgramId);
    }

    let (opcode, data) = instruction::parse_header(instruction_data)?;
    processor::process(program_id, accounts, opcode, data)
}
