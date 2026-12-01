/**
 * SILICON GENESIS (v44) — Chapter 6 (Final Chapter): UNIX Environment ARK-OS
 * ACT XIV (Stages 63–65): RAM_BANK & fork() / Blocking read() & WAIT_IO / fork -> exec -> wait
 * ACT XV  (Stages 66–68): Directory & inode open() / Sequential read/write/close + Cold Reboot / Interactive Shell arksh
 *
 * Continues directly from Chapter 5 Ending (2094.12.06 06:45):
 * 328 survivors across ARK-7 / ARK-3 / ARK-5 greet the dawn after the blizzard,
 * and Horizon Integrated Computing Center locks onto a freshly received southern relay
 * from ARK-2 (Southern Agricultural & Seed-Vault Shelter).
 *
 * ZERO CPU HARDWARE MODIFICATIONS:
 *   - Runs 100% natively on UNMODIFIED Chapter 4 ARK8_OS_HW (6,294 NAND / 12,588 CPU MOSFETs)
 *   - Bank-switching motherboard extension (bankedRam: true, FUZIX-style 8-bit UNIX):
 *       +1x player-forged REG_8B (bankSim, Stage 30 — 283 NAND / 566 MOSFETs) at MMIO 0xFA (250)
 *       2x 256B Physical RAM Banks (Bank 0 Kernel / Bank 1 User), backed by verified SRAM_16B (19,446 Board MOSFETs)
 */

function inst(op, rd = 0, rs = 0, imm = 0) {
  return { op, rd, rs, imm };
}

function idOf(op, rd = 0, rs = 0, imm = 0) {
  return `A8OS_${op}_${rd}_${rs}_${imm}`;
}

// =========================================================================
// Shared User Program Builders (verified on compiled ARK8_OS_HW MOSFETs)
// =========================================================================

function makeStage63User(mutChar) {
  return [
    inst('LDI', 0, 0, 4),       // 0: SYS_FORK
    inst('SYSCALL', 0, 0, 4),   // 1: Parent R0=1, Child R0=0
    inst('JNZ', 0, 0, 7),       // 2: Parent -> PC 7
    // Child (R0 == 0)
    inst('LDI', 2, 0, mutChar), // 3: mutation char ('X' / 'Z')
    inst('STOR', 0, 2, 37),     // 4: Mutate VA 37 <- 'X'/'Z' (Child PA = 0x80+37 = 0xA5!)
    inst('LDI', 2, 0, 37),      // 5: ptr = VA 37 ("XRK7" / "ZKAY")
    inst('JNZ', 2, 0, 10),      // 6: -> shared print loop(10)
    // Parent (R0 != 0)
    inst('ADDI', 0, 0, 255),    // 7: verify exact Child PID == 1!
    inst('JNZ', 0, 0, 12),      // 8: if R0 != 1 -> abort to EXIT!
    inst('LDI', 2, 0, 36),      // 9: ptr = VA 36 (":ARK7" / ":OKAY")
    // Shared print loop (PC 10..17, VA 20..35)
    inst('LDR', 1, 2, 0),       // 10: R1 <- MEM[VA ptr] via MMU_8B
    inst('JNZ', 1, 0, 14),      // 11: != 0 -> print
    inst('LDI', 0, 0, 3),       // 12: SYS_EXIT
    inst('SYSCALL', 0, 0, 3),   // 13: exit
    inst('LDI', 0, 0, 1),       // 14: SYS_WRITE
    inst('SYSCALL', 0, 0, 1),   // 15: print char
    inst('ADDI', 2, 0, 1),      // 16: ptr++
    inst('JNZ', 2, 0, 10),      // 17: loop
  ];
}

const STAGE_64_PROC_A = [
  inst('LDI', 0, 0, 2),       // 0: SYS_READ (KB empty -> blocks WAIT_IO!)
  inst('SYSCALL', 0, 0, 2),   // 1: resumes with R1 = 'K' / 'Q'
  inst('PUSH', 0, 1, 0),      // 2: save 1st key
  inst('LDI', 0, 0, 2),       // 3: 2nd SYS_READ (2nd key '!'/'?' ALREADY queued -> fast path!)
  inst('SYSCALL', 0, 0, 2),   // 4: immediate R1 = '!' / '?'
  inst('PUSH', 0, 1, 0),      // 5: save 2nd key
  inst('LDI', 1, 0, 65),      // 6: 'A'
  inst('LDI', 0, 0, 1),       // 7: SYS_WRITE
  inst('SYSCALL', 0, 0, 1),   // 8: print 'A'
  inst('LDI', 1, 0, 58),      // 9: ':'
  inst('LDI', 0, 0, 1),       // 10
  inst('SYSCALL', 0, 0, 1),   // 11: print ':'
  inst('POP', 2, 0, 0),       // 12: R2 = 2nd key
  inst('POP', 1, 0, 0),       // 13: R1 = 1st key
  inst('LDI', 0, 0, 1),       // 14
  inst('SYSCALL', 0, 0, 1),   // 15: print 1st key
  inst('LDI', 1, 0, 0),       // 16
  inst('ADD', 1, 2, 0),       // 17: R1 = 2nd key
  inst('LDI', 0, 0, 1),       // 18
  inst('SYSCALL', 0, 0, 1),   // 19: print 2nd key
  inst('LDI', 0, 0, 3),       // 20: SYS_EXIT
  inst('SYSCALL', 0, 0, 3),   // 21: exit
];

function makeStage64ProcB(chars, workIters = 2) {
  const out = [];
  for (let i = 0; i < chars.length; i++) {
    out.push(inst('LDI', 1, 0, chars.charCodeAt(i)));
    out.push(inst('LDI', 0, 0, 1));
    out.push(inst('SYSCALL', 0, 0, 1));
    if (i < chars.length - 1) {
      out.push(inst('LDI', 2, 0, workIters));
      const loopPc = out.length;
      out.push(inst('ADDI', 2, 0, 255));
      out.push(inst('JNZ', 2, 0, loopPc));
    }
  }
  out.push(inst('LDI', 0, 0, 3));
  out.push(inst('SYSCALL', 0, 0, 3));
  return out;
}

function makeStage65Parent(diskAddr) {
  return [
    inst('LDI', 1, 0, 80),       // 0: 'P'
    inst('LDI', 0, 0, 1),        // 1: SYS_WRITE (preserved across WRITE!)
    inst('SYSCALL', 0, 0, 1),    // 2: print 'P'
    inst('LDI', 0, 0, 4),        // 3: SYS_FORK
    inst('SYSCALL', 0, 0, 4),    // 4: Parent R0=1, Child R0=0
    inst('JNZ', 0, 0, 10),       // 5: Parent -> PC 10 (SYS_WAIT)
    // Child (R0 == 0)
    inst('PUSH', 0, 0, 0),       // 6: SP: 44->43 (enforces exec resets PCB1.sp <- 44!)
    inst('LDI', 1, 0, diskAddr), // 7: Disk binary addr (0x80 primary / 0xB0 alt)
    inst('LDI', 0, 0, 6),        // 8: SYS_EXEC
    inst('SYSCALL', 0, 0, 6),    // 9: exec!
    // Parent (R0 != 0)
    inst('LDI', 0, 0, 5),        // 10: SYS_WAIT
    inst('SYSCALL', 0, 0, 5),    // 11: resumes ONLY after Child exits!
    inst('LDI', 0, 0, 1),        // 12: SYS_WRITE
    inst('LDI', 1, 0, 62),       // 13: '>'
    inst('SYSCALL', 0, 0, 1),    // 14
    inst('LDI', 1, 0, 79),       // 15: 'O'
    inst('SYSCALL', 0, 0, 1),    // 16
    inst('LDI', 1, 0, 75),       // 17: 'K'
    inst('SYSCALL', 0, 0, 1),    // 18
    inst('LDI', 0, 0, 3),        // 19: SYS_EXIT
    inst('SYSCALL', 0, 0, 3),    // 20
  ];
}

function makePrintStrUser(str) {
  const out = [inst('LDI', 0, 0, 1)]; // SYS_WRITE (preserved!)
  for (let i = 0; i < str.length; i++) {
    out.push(inst('LDI', 1, 0, str.charCodeAt(i)));
    out.push(inst('SYSCALL', 0, 0, 1));
  }
  out.push(inst('LDI', 0, 0, 3));
  out.push(inst('SYSCALL', 0, 0, 3));
  return out;
}

function makeStage66User(name3) {
  return [
    inst('LDI', 1, 0, name3.charCodeAt(0)), // 0
    inst('LDI', 2, 0, name3.charCodeAt(1)), // 1
    inst('LDI', 3, 0, name3.charCodeAt(2)), // 2
    inst('LDI', 0, 0, 2),                   // 3: SYS_OPEN -> R0 = fd (0 or 1)
    inst('SYSCALL', 0, 0, 2),               // 4
    inst('LDI', 2, 0, 0),                   // 5
    inst('ADD', 2, 0, 0),                   // 6: R2 = fd
    // Read loop (7..14)
    inst('LDI', 0, 0, 4),                   // 7: SYS_READ_FD(R2 = fd) -> R1 = byte (0=EOF)
    inst('SYSCALL', 0, 0, 4),               // 8
    inst('JNZ', 1, 0, 12),                  // 9: != 0 -> print
    inst('LDI', 0, 0, 1),                   // 10: EOF -> open("bad")
    inst('JNZ', 0, 0, 15),                  // 11
    inst('LDI', 0, 0, 1),                   // 12: SYS_WRITE(R1)
    inst('SYSCALL', 0, 0, 1),               // 13
    inst('JNZ', 1, 0, 7),                   // 14: loop
    // Open unknown "bad" -> MUST return R0 = 255 (ENOENT)!
    inst('LDI', 1, 0, 98),                  // 15: 'b'
    inst('LDI', 2, 0, 97),                  // 16: 'a'
    inst('LDI', 3, 0, 100),                 // 17: 'd'
    inst('LDI', 0, 0, 2),                   // 18: SYS_OPEN("bad")
    inst('SYSCALL', 0, 0, 2),               // 19: R0 MUST be 255!
    inst('ADDI', 0, 0, 1),                  // 20: 255 + 1 == 0!
    inst('JNZ', 0, 0, 28),                  // 21: != 0 -> FAIL (skip ":E")
    inst('LDI', 1, 0, 58),                  // 22: ':'
    inst('LDI', 0, 0, 1),                   // 23
    inst('SYSCALL', 0, 0, 1),               // 24
    inst('LDI', 1, 0, 69),                  // 25: 'E'
    inst('LDI', 0, 0, 1),                   // 26
    inst('SYSCALL', 0, 0, 1),               // 27
    inst('LDI', 0, 0, 3),                   // 28: SYS_EXIT
    inst('SYSCALL', 0, 0, 3),               // 29
  ];
}

function makeStage67Pass1(tag0, tag1) {
  return [
    inst('LDI', 1, 0, 108),   // 0: 'l'
    inst('LDI', 2, 0, 111),   // 1: 'o'
    inst('LDI', 3, 0, 103),   // 2: 'g'
    inst('LDI', 0, 0, 2),     // 3: SYS_OPEN("log") -> R2 = fd
    inst('SYSCALL', 0, 0, 2), // 4
    inst('LDI', 0, 0, 4),     // 5: 1st read(fd) -> R1 = 'A'/'P'
    inst('SYSCALL', 0, 0, 4), // 6
    inst('LDI', 0, 0, 1),     // 7: SYS_WRITE_CRT(R1)
    inst('SYSCALL', 0, 0, 1), // 8
    inst('LDI', 0, 0, 4),     // 9: 2nd consecutive read(fd) -> R1 = 'B'/'Q'
    inst('SYSCALL', 0, 0, 4), // 10
    inst('LDI', 0, 0, 1),     // 11
    inst('SYSCALL', 0, 0, 1), // 12
    inst('LDI', 0, 0, 6),     // 13: SYS_CLOSE(R2)
    inst('SYSCALL', 0, 0, 6), // 14
    inst('LDI', 0, 0, 4),     // 15: read(fd) AFTER close -> MUST return R1 = 255!
    inst('SYSCALL', 0, 0, 4), // 16
    inst('ADDI', 1, 0, 1),    // 17: 255 + 1 == 0!
    inst('JNZ', 1, 0, 22),    // 18: not 255 -> skip '!'
    inst('LDI', 1, 0, 33),    // 19: '!'
    inst('LDI', 0, 0, 1),     // 20
    inst('SYSCALL', 0, 0, 1), // 21: print '!'
    inst('LDI', 1, 0, 116),   // 22: 't'
    inst('LDI', 2, 0, 97),    // 23: 'a'
    inst('LDI', 3, 0, 103),   // 24: 'g'
    inst('LDI', 0, 0, 2),     // 25: SYS_OPEN("tag")
    inst('SYSCALL', 0, 0, 2), // 26
    inst('LDI', 1, 0, tag0),  // 27: 'O' / 'H'
    inst('LDI', 0, 0, 5),     // 28: SYS_WRITE_FD
    inst('SYSCALL', 0, 0, 5), // 29
    inst('LDI', 1, 0, tag1),  // 30: 'K' / 'I'
    inst('LDI', 0, 0, 5),     // 31
    inst('SYSCALL', 0, 0, 5), // 32
    inst('LDI', 0, 0, 6),     // 33: SYS_CLOSE
    inst('SYSCALL', 0, 0, 6), // 34
    inst('LDI', 1, 0, 87),    // 35: 'W'
    inst('LDI', 0, 0, 1),     // 36
    inst('SYSCALL', 0, 0, 1), // 37: print 'W'
    inst('LDI', 0, 0, 3),     // 38: SYS_EXIT
    inst('SYSCALL', 0, 0, 3), // 39 (40 insts = 80B == LIMIT 80)
  ];
}

const STAGE_67_REBOOT_READER = [
  inst('LDI', 1, 0, 116),   // 0: 't'
  inst('LDI', 2, 0, 97),    // 1: 'a'
  inst('LDI', 3, 0, 103),   // 2: 'g'
  inst('LDI', 0, 0, 2),     // 3: SYS_OPEN("tag")
  inst('SYSCALL', 0, 0, 2), // 4
  inst('LDI', 0, 0, 4),     // 5: 1st read(fd) -> R1
  inst('SYSCALL', 0, 0, 4), // 6
  inst('LDI', 0, 0, 1),     // 7: SYS_WRITE_CRT(R1)
  inst('SYSCALL', 0, 0, 1), // 8
  inst('LDI', 0, 0, 4),     // 9: 2nd read(fd) -> R1
  inst('SYSCALL', 0, 0, 4), // 10
  inst('LDI', 0, 0, 1),     // 11
  inst('SYSCALL', 0, 0, 1), // 12
  inst('LDI', 0, 0, 6),     // 13: SYS_CLOSE
  inst('SYSCALL', 0, 0, 6), // 14
  inst('LDI', 0, 0, 3),     // 15: SYS_EXIT
  inst('SYSCALL', 0, 0, 3), // 16
];

const STAGE_68_ARKSH = [
  // 26 instructions (PC 0..25 = VA 0..51), cmdline VA 52..59 ("cat log\n", arg VA 56..58),
  // vDSO RET PC 30 (VA 60..61), stack slot VA 62 (SP = 62 EVEN -> clears RAM_BANK = 0 & sets R2 != 0!)
  // Active Fork/Exec/Argv/vDSO Frame = VA 44..61 (18 bytes)
  inst('LDI', 1, 0, 36),     // 0: '$'
  inst('LDI', 0, 0, 2),      // 1: SYS_WRITE
  inst('SYSCALL', 0, 0, 2),  // 2: print '$'
  inst('LDI', 1, 0, 32),     // 3: ' '
  inst('LDI', 0, 0, 2),      // 4: SYS_WRITE
  inst('SYSCALL', 0, 0, 2),  // 5: print ' '
  inst('JNZ', 2, 0, 18),     // 6: 2nd pass (R2=62!=0 after wait) -> PC 18 (EXIT!)
  inst('LDI', 3, 0, 52),     // 7: cmdline buf = VA 52..59 ("cat log\n", arg VA 56..58)
  inst('LDI', 0, 0, 1),      // 8: SYS_READ (R2==0 -> KB!)
  inst('SYSCALL', 0, 0, 1),  // 9: R1 <- KB[0xF1]
  inst('STR', 1, 3, 0),      // 10: buf[R3] <- R1
  inst('ADDI', 3, 0, 1),     // 11: R3++
  inst('ADDI', 1, 0, 246),   // 12: R1 - '\n'(10)
  inst('JNZ', 1, 0, 8),      // 13: loop until '\n'
  inst('JNZ', 3, 0, 20),     // 14: -> PC 20 (FORK/EXEC frame, R3=60!=0)
  // Parent wait + 2nd prompt + exit (PC 15..19 = VA 30..39)
  inst('LDI', 0, 0, 5),      // 15: Parent -> SYS_WAIT
  inst('SYSCALL', 0, 0, 5),  // 16: resumes with R2=62!=0!
  inst('JNZ', 2, 0, 0),      // 17: print 2nd "$ "!
  inst('LDI', 0, 0, 3),      // 18: SYS_EXIT
  inst('SYSCALL', 0, 0, 3),  // 19
  // Active Fork/Exec Frame (PC 20..25 = VA 40..51; Child resumes at PC 22 = VA 44!)
  inst('LDI', 0, 0, 4),      // 20: SYS_FORK -> Parent R0=0x90!=0, Child R0==0
  inst('SYSCALL', 0, 0, 4),  // 21
  inst('JNZ', 0, 0, 15),     // 22 (VA 44): Parent -> PC 15 (WAIT!), Child falls through!
  inst('LDI', 1, 0, 128),    // 23 (VA 46): Child -> Disk 0x80 (cat binary!)
  inst('LDI', 0, 0, 6),      // 24 (VA 48): SYS_EXEC
  inst('SYSCALL', 0, 0, 6),  // 25 (VA 50): exec cat!
];

const STAGE_68_CAT_BIN = [
  // Compiled cat binary on Disk 0x80 (15 instructions = 30 bytes: VA 0..29; leaves cmdline VA 52..59 intact!)
  inst('LOAD', 1, 0, 56),    // 0: argv[0] ('l' / 's')
  inst('LOAD', 3, 0, 58),    // 1: argv[2] ('g' / 's')
  inst('LDI', 0, 0, 7),      // 2: SYS_OPEN(R1, R3) -> sets R2 = blockAddr != 0 (fd!)
  inst('SYSCALL', 0, 0, 7),  // 3
  inst('LDI', 0, 0, 1),      // 4: SYS_READ(R2!=0 -> FD1) -> R1 = byte (0=EOF)
  inst('SYSCALL', 0, 0, 1),  // 5
  inst('JNZ', 1, 0, 12),     // 6: != 0 -> write to CRT!
  inst('LDI', 1, 0, 1),      // 7: EOF -> fd = 1 arg for close(fd=1) (makes R0 unique zero reg!)
  inst('LDI', 0, 0, 8),      // 8: SYS_CLOSE(fd=1)
  inst('SYSCALL', 0, 0, 8),  // 9
  inst('LDI', 0, 0, 3),      // 10: SYS_EXIT -> wakes Parent arksh!
  inst('SYSCALL', 0, 0, 3),  // 11
  inst('LDI', 0, 0, 2),      // 12: SYS_WRITE(R1)
  inst('SYSCALL', 0, 0, 2),  // 13
  inst('JNZ', 1, 0, 4),      // 14: next byte!
];

export const CHAPTER6_STAGES = [
  // =========================================================================
  // ACT XIV — UNIX PROCESS MODEL (STAGES 63–65)
  // =========================================================================
  {
    id: 'stage_63',
    number: 63,
    act: 14,
    chapter: 6,
    code: '63',
    kind: 'ark8_os_program',
    minDataAddr: 208,
    title: 'メモリ2倍化と親子複製・fork()の誕生',
    revealedTitle: 'RAM_BANK切替＆fork()親子複製（FORK_CLONE）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・バンク切替RAM拡張基板（0xFA RAM_BANK）',
      trouble: '嵐の夜明けと同時に南方シェルター・アーク2からの新中継波を受信！ 4シェルター統合UNIX環境を載せたいが、第5章のマイクロカーネルは256バイト統一RAMを256/256B使い切ってしまった！',
      condition: '無改造の ARK8_OS_HW に第3章自作 REG_8B を1個（0xFA RAM_BANK）だけ増設し、Bank 0（カーネル）と Bank 1（ユーザー）を分離！ SYS_FORK（34〜44番地）で親砂場 0x40 の48バイトを子砂場 0x80 へ丸ごと複製し、子へ R0=0・親へ R0=1 を返せ！（XRK7:ARK7 ＆ ZKAY:OKAY）',
      shortRule: '34..44: STOR R0,[250] → LDR R0,[R1] → STR R0,[R2] → (R1++,R2++) → ADDI R3,255 → JNZ R3,35 → STOR R3,[250] → STOR R3,[220] → STOR R0,[212]！',
      stakes: 'CPUを1本も変えずにバンク切替と UNIX fork() を実現し、同一仮想番地が親子で物理分離される仮想空間の奇跡を証明する',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      bankedRam: true,
      goalTitle: '目標：fork()で親砂場(0x40)を子砂場(0x80)へ丸ごと複製し、同じ仮想番地37を子が書き換えても親が無傷であることを証明せよ！（XRK7:ARK7 ＆ ZKAY:OKAY）',
      targetCrt: 'XRK7:ARK7',
      altCrt: 'ZKAY:OKAY',
      maxCycles: 650,
      memInspectorPreset: 'fork_clone',
      kernelMeta: {
        pcb0Addr: 208,
        pcb1Addr: 216,
        curPcbAddr: 224,
        vdsoPc: 22,
        sandboxLimit: 48,
        parentBase: 0x40,
        childBase: 0x80,
        sharedVa: 37,
        parentPa: 0x40 + 37,
        childPa: 0x80 + 37,
        showBankReg: true,
        procLabels: ['PID 0 (親プロセス 0x40)', 'PID 1 (子プロセス 0x80)'],
      },
      sectionHeaders: {
        0: { title: '🔒 0x00 BOOT（LIMIT=48設定・親プロセス起動・固定）', cls: 'vec-locked' },
        8: { title: '🔒 0x08 SYSCALL 入口 ＆ 0x0C FAULT（固定）', cls: 'vec-locked' },
        30: { title: '🧬 SYS_FORK 親子メモリ複製 ＆ 返り値分岐（①〜⑧ 8命令を実装！）', cls: 'vec-syscall' },
      },
      initialRam: {
        208: 1, 209: 64, 210: 0, 211: 44, 212: 0, 213: 0, 214: 0, 215: 0,
        216: 0, 217: 128, 218: 0, 219: 44, 220: 4, 221: 0, 222: 0, 223: 0,
        224: 208,
      },
      userPrograms: [
        {
          name: 'PARENT_ARK7',
          baseAddr: 0x40,
          vdsoPc: 22,
          instructions: makeStage63User(88),
          dataBytes: { 36: 58, 37: 65, 38: 82, 39: 75, 40: 55, 41: 0 }, // ":ARK7\0"
        },
      ],
      altUserPrograms: [
        {
          name: 'PARENT_OKAY',
          baseAddr: 0x40,
          vdsoPc: 22,
          instructions: makeStage63User(90),
          dataBytes: { 36: 58, 37: 79, 38: 75, 39: 65, 40: 89, 41: 0 }, // ":OKAY\0"
        },
      ],
      kernelLib: [
        // sched_check (PC 4..6)
        { addr: 4, part: inst('LDR', 2, 0, 0), module: 'sched' },
        { addr: 5, part: inst('JNZ', 2, 0, 48), module: 'sched' },
        { addr: 6, part: inst('HALT', 0, 0, 0), module: 'sched' },
        // EXIT tail (PC 13..17)
        { addr: 13, part: inst('LOAD', 1, 0, 224), module: 'exit' },
        { addr: 14, part: inst('STR', 0, 1, 0), module: 'exit' },
        { addr: 15, part: inst('LDI', 0, 0, 168), module: 'exit' },
        { addr: 16, part: inst('SUB', 0, 1, 0), module: 'exit' },
        { addr: 17, part: inst('JNZ', 0, 0, 4), module: 'exit' },
        // vDSO gate (PC 20..21 -> EPC=22 -> User PC 22: POP R0; RET)
        { addr: 20, part: inst('LDI', 0, 0, 0), module: 'vdso' },
        { addr: 21, part: inst('SYSCALL', 0, 0, 0), module: 'vdso' },
        // SYSCALL dispatch (PC 22..29)
        { addr: 22, part: inst('STOR', 0, 0, 225), module: 'syscall' },
        { addr: 23, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 24, part: inst('JNZ', 0, 0, 27), module: 'syscall' },
        { addr: 25, part: inst('STOR', 0, 1, 240), module: 'syscall' },
        { addr: 26, part: inst('IRET', 0, 0, 0), module: 'syscall' },
        { addr: 27, part: inst('ADDI', 0, 0, 254), module: 'syscall' },
        { addr: 28, part: inst('JNZ', 0, 0, 73), module: 'syscall' },
        { addr: 29, part: inst('JNZ', 2, 0, 13), module: 'syscall' },
        // restore_ctx (PC 48..72 -> vDSO 20)
        { addr: 48, part: inst('STOR', 0, 0, 224), module: 'restore_ctx' },
        { addr: 49, part: inst('ADDI', 0, 0, 1), module: 'restore_ctx' },
        { addr: 50, part: inst('STOR', 0, 0, 246), module: 'restore_ctx' },
        { addr: 51, part: inst('POP', 3, 0, 0), module: 'restore_ctx' },
        { addr: 52, part: inst('POP', 1, 0, 0), module: 'restore_ctx' },
        { addr: 53, part: inst('POP', 2, 0, 0), module: 'restore_ctx' },
        { addr: 54, part: inst('POP', 0, 0, 0), module: 'restore_ctx' },
        { addr: 55, part: inst('STOR', 0, 3, 244), module: 'restore_ctx' },
        { addr: 56, part: inst('ADD', 3, 2, 0), module: 'restore_ctx' },
        { addr: 57, part: inst('ADDI', 2, 0, 254), module: 'restore_ctx' },
        { addr: 58, part: inst('STOR', 0, 2, 227), module: 'restore_ctx' },
        { addr: 59, part: inst('LDI', 2, 0, 1), module: 'restore_ctx' },
        { addr: 60, part: inst('STOR', 0, 2, 250), module: 'restore_ctx' },
        { addr: 61, part: inst('ADDI', 3, 0, 255), module: 'restore_ctx' },
        { addr: 62, part: inst('STR', 1, 3, 0), module: 'restore_ctx' },
        { addr: 63, part: inst('ADDI', 3, 0, 255), module: 'restore_ctx' },
        { addr: 64, part: inst('STR', 0, 3, 0), module: 'restore_ctx' },
        { addr: 65, part: inst('LDI', 2, 0, 0), module: 'restore_ctx' },
        { addr: 66, part: inst('STOR', 0, 2, 250), module: 'restore_ctx' },
        { addr: 67, part: inst('POP', 1, 0, 0), module: 'restore_ctx' },
        { addr: 68, part: inst('POP', 2, 0, 0), module: 'restore_ctx' },
        { addr: 69, part: inst('POP', 3, 0, 0), module: 'restore_ctx' },
        { addr: 70, part: inst('LOAD', 0, 0, 227), module: 'restore_ctx' },
        { addr: 71, part: inst('STOR', 0, 0, 246), module: 'restore_ctx' },
        { addr: 72, part: inst('JNZ', 0, 0, 20), module: 'restore_ctx' },
        // fast_clone_pcb (PC 73..84 -> sys_fork 30)
        { addr: 73, part: inst('LOAD', 0, 0, 247), module: 'clone_pcb' },
        { addr: 74, part: inst('STOR', 0, 0, 210), module: 'clone_pcb' },
        { addr: 75, part: inst('STOR', 0, 0, 218), module: 'clone_pcb' },
        { addr: 76, part: inst('LOAD', 0, 0, 246), module: 'clone_pcb' },
        { addr: 77, part: inst('STOR', 0, 0, 211), module: 'clone_pcb' },
        { addr: 78, part: inst('STOR', 0, 0, 219), module: 'clone_pcb' },
        { addr: 79, part: inst('LOAD', 0, 0, 225), module: 'clone_pcb' },
        { addr: 80, part: inst('STOR', 0, 0, 212), module: 'clone_pcb' },
        { addr: 81, part: inst('STOR', 0, 0, 220), module: 'clone_pcb' },
        { addr: 82, part: inst('LDI', 0, 0, 1), module: 'clone_pcb' },
        { addr: 83, part: inst('STOR', 0, 0, 216), module: 'clone_pcb' },
        { addr: 84, part: inst('JNZ', 0, 0, 30), module: 'clone_pcb' },
      ],
      rows: [
        { addr: 0, slotId: 'line_0', locked: true, fixedPart: inst('LDI', 0, 0, 48), label: 'Boot：LIMIT=48(0x30)' },
        { addr: 1, slotId: 'line_1', locked: true, fixedPart: inst('STOR', 0, 0, 245), label: 'Boot：MMU_LIMIT[245] ← 48' },
        { addr: 2, slotId: 'line_2', locked: true, fixedPart: inst('LDI', 0, 0, 208), label: 'Boot：親プロセス PCB0(208) を選択' },
        { addr: 3, slotId: 'line_3', locked: true, fixedPart: inst('JNZ', 0, 0, 48), label: 'Boot：restore_ctx(48番)で親起動!' },
        { addr: 8, slotId: 'line_8', locked: true, fixedPart: inst('JNZ', 0, 0, 22), label: '[0x08] 通常SYSCALL(22番)へ' },
        { addr: 9, slotId: 'line_9', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[0x08] vDSO降格 IRET' },
        { addr: 12, slotId: 'line_12', locked: true, fixedPart: inst('HALT', 0, 0, 0), label: '[0x0C FAULT] 安全停止' },
        { addr: 30, slotId: 'line_30', locked: true, fixedPart: inst('LDI', 1, 0, 64), label: '[fork] コピー元 R1 ← 親砂場 0x40(64)' },
        { addr: 31, slotId: 'line_31', locked: true, fixedPart: inst('LDI', 2, 0, 128), label: '[fork] コピー先 R2 ← 子砂場 0x80(128)' },
        { addr: 32, slotId: 'line_32', locked: true, fixedPart: inst('LDI', 3, 0, 48), label: '[fork] 複製サイズ R3 ← 48バイト(砂場丸ごと)' },
        { addr: 33, slotId: 'line_33', locked: true, fixedPart: inst('LDI', 0, 0, 1), label: '[fork] Bank 1 切替フラグ 1 を準備' },
        { addr: 34, slotId: 'line_34', ideal: idOf('STOR', 0, 0, 250), label: '① RAM_BANK[250=0xFA] ← 1（ユーザーBank 1へ切替!）', placeholder: 'STOR R0, [250]' },
        { addr: 35, slotId: 'line_35', ideal: idOf('LDR', 0, 1, 0), label: '② 親砂場 [R1] から1バイト読込 (R0←ram1[R1])', placeholder: 'LDR R0, [R1]' },
        { addr: 36, slotId: 'line_36', ideal: idOf('STR', 0, 2, 0), label: '③ 子砂場 [R2] へ1バイト複製 (ram1[R2]←R0)', placeholder: 'STR R0, [R2]' },
        { addr: 37, slotId: 'line_37', locked: true, fixedPart: inst('ADDI', 1, 0, 1), label: '[fork] コピー元 R1++' },
        { addr: 38, slotId: 'line_38', locked: true, fixedPart: inst('ADDI', 2, 0, 1), label: '[fork] コピー先 R2++' },
        { addr: 39, slotId: 'line_39', ideal: idOf('ADDI', 3, 0, 255), label: '④ 残りバイト数を減算 (R3-- = +255)', placeholder: 'ADDI R3, 255' },
        { addr: 40, slotId: 'line_40', ideal: idOf('JNZ', 3, 0, 35), label: '⑤ R3≠0 なら35番地へ全48バイト複製継続', placeholder: 'JNZ R3, 35' },
        { addr: 41, slotId: 'line_41', ideal: idOf('STOR', 0, 3, 250), label: '⑥ RAM_BANK[250] ← 0（R3=0でカーネルBank 0復帰!）', placeholder: 'STOR R3, [250]' },
        { addr: 42, slotId: 'line_42', ideal: idOf('STOR', 0, 3, 220), label: '⑦ 子PCB1.r0 [220] ← 0（子プロセスへ 0 を返却!）', placeholder: 'STOR R3, [220]' },
        { addr: 43, slotId: 'line_43', locked: true, fixedPart: inst('LDI', 0, 0, 1), label: '[fork] 親プロセスへ返す子PID 1 を準備' },
        { addr: 44, slotId: 'line_44', ideal: idOf('STOR', 0, 0, 212), label: '⑧ 親PCB0.r0 [212] ← 1（親プロセスへ子PID 1 を返却!）', placeholder: 'STOR R0, [212]' },
        { addr: 45, slotId: 'line_45', locked: true, fixedPart: inst('LDI', 0, 0, 216), label: '[fork] まず子プロセス PCB1(216) を選択' },
        { addr: 46, slotId: 'line_46', locked: true, fixedPart: inst('JNZ', 0, 0, 48), label: '[fork] restore_ctx(48番)で子から実行再開!' },
      ],
    },
    plainGoal: 'RAM_BANK（0xFA=250）でユーザー専用 Bank 1 へ切り替えて親砂場 0x40 の48バイトを子砂場 0x80 へ複製し、Bank 0 へ戻って子 PCB1.r0=0・親 PCB0.r0=1 を設定する UNIX fork() を実装しよう！',
    beginnerNote:
      '第6章のボードには、あなたが第3章で自作した REG_8B がたった1個（566 MOSFET）だけ MMIO 0xFA（250番地：RAM_BANK）に追加され、カーネル専用の Bank 0 とユーザー専用の Bank 1 が物理分離されました！ 34番地で RAM_BANK ← 1 にしてから親 [R1]→子 [R2] を48バイト複製し、ループ終了時は R3=0 になっているのでそのまま 41: STOR R3, [250] で Bank 0 復帰、42: STOR R3, [220] で子へ 0、44: STOR R0, [212] で親へ 1 を返します！',
    introDialogue: [
      {
        speaker: 'ren',
        showIncident: true,
        text: '『……おはよう、ホライズン！！ 2094年12月6日、午前6時45分──嵐が抜けた直後の南向きアンテナが、ものすごい電波を拾ったよ！！ 南方農園・種子保管シェルター【アーク2】が生きていて、アーク7・アーク3・アーク5と4拠点ネットワークを結びたいって応答してきたんだ！！』',
      },
      {
        speaker: 'mina',
        text: 'アーク2の仲間たちまで……！！ 328人のホライズンに加えて、南の農業シェルターとも繋がれるなんて夢みたいだよ！ そのためにも、今朝話していた本物の UNIX 環境『ARK-OS』を仕上げなきゃね！',
      },
      {
        speaker: 'kai',
        text: 'ところが1つ、物理的な大問題にぶつかったぜ主任！ 第5章の最終マイクロカーネル（Stage 62）のメモリ使用量を測ったら──256バイトの統一RAMを、カーネル本体と2つの砂場で【256 / 256バイトぴったり満杯】まで使い切っちまってたんだ！ このままじゃ fork もファイルシステムも対話シェルも入らねえ！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: '最終章・ACT XIV 開幕：FUZIX流バンク切替 ＆ UNIX fork()（動く図解）',
          title: '🧬 +1×REG_8B (0xFA RAM_BANK) で Bank 0(カーネル) / Bank 1(ユーザー) 分離 → fork() 複製！',
          anim: 'ch6_fork_clone',
          rule: 'CPU本体 ARK8_OS_HW は無改造！ ボードに REG_8B を1個足し、親 0x40 を子 0x80 へ複製して R0=1(親) / R0=0(子) で分岐させよ！',
          accent: '#52c8ff',
        },
        text: '心配はいらない！ 実在の8ビット UNIX（UZI や FUZIX）が Z80 でやったのと同じ王道の知恵を使うんだ。CPU の ARK8_OS_HW（12,588 MOSFET）は配線1本変えない！ マザーボードに君が第3章で作った 8ビットレジスタ REG_8B（566 MOSFET）をたった1個だけ MMIO 0xFA（250番地：RAM_BANK）として増設し、カーネル専用 Bank 0 とユーザー専用 Bank 1 へ2倍化したぞ！ さあ最終章の第一歩──親プロセスを丸ごと複製する UNIX【fork()】を組み上げよう！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'ren',
        text: '『うわあああ！！ 鳥肌が止まらないよ！！ 画面に【XRK7:ARK7】、別文字列検証も【ZKAY:OKAY】が一発で出た！！ しかもちょっとメモリ監視パネルを見て！！ 子プロセスは仮想番地 VA 37 を A から X に書き換えたのに、同じ仮想番地 VA 37 を読んだ親プロセスは A のまま一文字も汚れていないんだよ！！』',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'モジュール図鑑へ登録：FORK_CLONE（仮想空間分離の到達点）',
          title: '🧬 同じ VA 37 が 親 PA 0x65("A") と 子 PA 0xA5("X") に分かれる奇跡！',
          anim: 'ch6_fork_clone',
          rule: '同一SYSCALLから親はR0=1、子はR0=0で帰還し、MMU_8Bが仮想番地37を別々の物理RAMへ翻訳した！',
          accent: '#52c8ff',
        },
        text: 'それこそが計算機科学で最も美しい到達点の1つだ！！ 親も子も「まったく同じ仮想番地 VA 37」を見ているのに、君が第4章で作った MMU_8B が親の VA 37 を物理番地 PA 0x65（0x40+37）へ、子の VA 37 を物理番地 PA 0xA5（0x80+37）へ物理翻訳しているから、子が書き換えても親は無傷のままなのだ！ Bank 1 の [0x65] と [0xA5] の書き込み犯人ログを比べれば、0xA5 を書いたのは子プロセスだけだと一目瞭然だぞ！',
      },
      {
        speaker: 'kai',
        text: 'すげえ……CPU無改造で、俺たちが第3章で作った REG_8B を1個足しただけで本物の UNIX fork() が動いちまったぜ！ よし、次はキーボード入力を待つときにCPUを無駄回しさせないブロッキング read() と待機キュー【WAIT_IO】へ進むぞ！',
      },
    ],
    hints: [
      '【Bank 1 切替と48バイト複製ループ（34〜40番地）】30〜33番地で R1=64(親)、R2=128(子)、R3=48(バイト数)、R0=1 が準備済みです！ まず 34: STOR R0, [250] で Bank 1 へ切り替え、35: LDR R0, [R1] で親から1バイト読込、36: STR R0, [R2] で子へ書込！ 37〜38番地で R1++・R2++ されるので、39: ADDI R3, 255（−1）と 40: JNZ R3, 35 で48回ループします！',
      '【Bank 0 復帰と R0 返り値分岐（41〜44番地）】ループ終了時、R3 はちょうど 0 になっています！ 41: STOR R3, [250] で必ずカーネル Bank 0 へ戻してから、42: STOR R3, [220] で子 PCB1.r0 に 0 をセット！ 43番地で R0=1 が用意されるので、44: STOR R0, [212] で親 PCB0.r0 に子PID 1 をセットします！',
      '【全8行の答え】34: STOR R0, [250] ／ 35: LDR R0, [R1] ／ 36: STR R0, [R2] ／ 39: ADDI R3, 255 ／ 40: JNZ R3, 35 ／ 41: STOR R3, [250] ／ 42: STOR R3, [220] ／ 44: STOR R0, [212]',
    ],
    tests: [],
    rewardChip: {
      id: 'CH6_FORK_CLONE',
      name: 'FORK_CLONE',
      color: '#1b6d96',
      accent: '#52c8ff',
      description: 'RAM_BANK(0xFA)切替によるBank 1親子複製とR0=1/0分岐を実装したUNIX fork()機構',
      isLabReward: true,
    },
    codexUnlock: ['unix_bank_fork'],
  },

  // =========================================================================
  // STAGE 64: WAIT_IO (ACT XIV)
  // =========================================================================
  {
    id: 'stage_64',
    number: 64,
    act: 14,
    chapter: 6,
    code: '64',
    kind: 'ark8_os_program',
    minDataAddr: 216,
    title: '入力待ちでCPUを止めるな・ブロッキング read() と WAIT_IO',
    revealedTitle: 'ブロッキング read() ＆ WAIT_IO 待機キュー（WAIT_IO）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・キーボード入力ポート（0xF1）＆プロセス状態管理',
      trouble: '操作コンソール（プロセスA）がアーク2からの入力をキーボード 0xF1 で待つ間、キーが空なのに何度もCPUを空回し（ビジーウェイト）してしまい、裏で動く電力・気象監視（プロセスB）の実行時間を奪っている！',
      condition: 'SYS_READ（16〜19番地）で KB[241] が有れば即 IRET、空なら PCB0.state[216] を 2（WAIT_IO）にして眠らせ B を先行稼働させよ！ さらに起床チェック（34〜39番地）で遅延キー到着を検知したら PCB0.r1[221] へ配達し state を 1（READY）へ起こせ！（B1A:K!2 ＆ W34A:Q?）',
      shortRule: 'read(16..19): LOAD R1,[241] → JNZ R1,21 → LDI R0,2 → STOR R0,[216] ／ wake(34..39): LOAD R0,[241] → JNZ R0,37 → STOR R0,[221] → STOR R0,[216]！',
      stakes: '入力待ちプロセスをCPUから外して休眠させ、ハードウェア入力の到着で自動起床させる本物のブロッキングI/Oを確立する',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      bankedRam: true,
      goalTitle: '目標：キーボード空の read() でプロセスAを WAIT_IO(2) へ眠らせてBを先行稼働させ、遅延キー到着でAを自動起床させよ！',
      targetCrt: 'B1A:K!2',
      altCrt: 'W34A:Q?',
      maxCycles: 650,
      memInspectorPreset: 'wait_io',
      kernelMeta: {
        pcb0Addr: 216,
        pcb1Addr: 224,
        curPcbAddr: 232,
        vdsoPc: 30,
        sandboxLimit: 64,
        showBankReg: true,
        procLabels: ['PID 0 (プロセスA: キー入力待機)', 'PID 1 (プロセスB: 演算進行)'],
      },
      sectionHeaders: {
        0: { title: '🔒 0x00 BOOT（LIMIT=64・プロセスA起動・固定）', cls: 'vec-locked' },
        8: { title: '🔒 0x08 SYSCALL 入口 ＆ 0x0C FAULT（固定）', cls: 'vec-locked' },
        16: { title: '⌨️ SYS_READ ブロッキング待機（①〜④ 4命令を実装！）', cls: 'vec-syscall' },
        30: { title: '🔔 I/O起床チェック ＆ キー配達（⑤〜⑧ 4命令を実装！）', cls: 'vec-irq' },
      },
      initialRam: {
        216: 1, 217: 64, 218: 0, 219: 60, 220: 0, 221: 0, 222: 0, 223: 0,
        224: 1, 225: 128, 226: 0, 227: 60, 228: 0, 229: 0, 230: 0, 231: 0,
        232: 216,
      },
      scheduledKeys: [{ cycle: 140, key: 'K' }, { cycle: 140, key: '!' }],
      altScheduledKeys: [{ cycle: 215, key: 'Q' }, { cycle: 215, key: '?' }],
      userPrograms: [
        { name: 'PROC_A_READ', baseAddr: 0x40, vdsoPc: 30, instructions: STAGE_64_PROC_A },
        { name: 'PROC_B_WORK', baseAddr: 0x80, vdsoPc: 30, instructions: makeStage64ProcB('B12', 4) },
      ],
      altUserPrograms: [
        { name: 'PROC_A_READ', baseAddr: 0x40, vdsoPc: 30, instructions: STAGE_64_PROC_A },
        { name: 'PROC_W_WORK', baseAddr: 0x80, vdsoPc: 30, instructions: makeStage64ProcB('W34', 1) },
      ],
      kernelLib: [
        { addr: 4, part: inst('STOR', 0, 0, 233), module: 'irq' },
        { addr: 5, part: inst('LOAD', 0, 0, 246), module: 'irq' },
        { addr: 6, part: inst('STOR', 0, 0, 234), module: 'irq' },
        { addr: 7, part: inst('JNZ', 0, 0, 54), module: 'irq' },
        { addr: 22, part: inst('LOAD', 0, 0, 246), module: 'save_ctx' },
        { addr: 23, part: inst('STOR', 0, 0, 234), module: 'save_ctx' },
        { addr: 24, part: inst('JNZ', 0, 0, 54), module: 'save_ctx' },
        { addr: 27, part: inst('STOR', 0, 0, 246), module: 'restore_ctx' },
        { addr: 28, part: inst('LDI', 0, 0, 0), module: 'vdso' },
        { addr: 29, part: inst('SYSCALL', 0, 0, 0), module: 'vdso' },
        { addr: 41, part: inst('STOR', 0, 0, 233), module: 'syscall' },
        { addr: 42, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 43, part: inst('JNZ', 0, 0, 46), module: 'syscall' },
        { addr: 44, part: inst('STOR', 0, 1, 240), module: 'syscall' },
        { addr: 45, part: inst('IRET', 0, 0, 0), module: 'syscall' },
        { addr: 46, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 47, part: inst('JNZ', 0, 0, 50), module: 'syscall' },
        { addr: 48, part: inst('LDI', 0, 0, 1), module: 'syscall' },
        { addr: 49, part: inst('JNZ', 0, 0, 16), module: 'syscall' },
        { addr: 50, part: inst('LOAD', 1, 0, 232), module: 'exit' },
        { addr: 51, part: inst('LDI', 0, 0, 0), module: 'exit' },
        { addr: 52, part: inst('STR', 0, 1, 0), module: 'exit' },
        { addr: 53, part: inst('JNZ', 1, 0, 30), module: 'exit' },
        { addr: 54, part: inst('LOAD', 0, 0, 232), module: 'save_ctx' },
        { addr: 55, part: inst('ADDI', 0, 0, 8), module: 'save_ctx' },
        { addr: 56, part: inst('STOR', 0, 0, 246), module: 'save_ctx' },
        { addr: 57, part: inst('PUSH', 0, 3, 0), module: 'save_ctx' },
        { addr: 58, part: inst('PUSH', 0, 2, 0), module: 'save_ctx' },
        { addr: 59, part: inst('PUSH', 0, 1, 0), module: 'save_ctx' },
        { addr: 60, part: inst('LOAD', 0, 0, 233), module: 'save_ctx' },
        { addr: 61, part: inst('PUSH', 0, 0, 0), module: 'save_ctx' },
        { addr: 62, part: inst('LOAD', 0, 0, 234), module: 'save_ctx' },
        { addr: 63, part: inst('PUSH', 0, 0, 0), module: 'save_ctx' },
        { addr: 64, part: inst('LOAD', 1, 0, 247), module: 'save_ctx' },
        { addr: 65, part: inst('PUSH', 0, 1, 0), module: 'save_ctx' },
        { addr: 66, part: inst('JNZ', 0, 0, 30), module: 'save_ctx' },
        { addr: 67, part: inst('LOAD', 1, 0, 232), module: 'sched' },
        { addr: 68, part: inst('LDI', 0, 0, 184), module: 'sched' },
        { addr: 69, part: inst('SUB', 0, 1, 0), module: 'sched' },
        { addr: 70, part: inst('LDR', 2, 0, 0), module: 'sched' },
        { addr: 71, part: inst('ADDI', 2, 0, 255), module: 'sched' },
        { addr: 72, part: inst('JNZ', 2, 0, 74), module: 'sched' },
        { addr: 73, part: inst('JNZ', 0, 0, 82), module: 'sched' },
        { addr: 74, part: inst('LDR', 2, 1, 0), module: 'sched' },
        { addr: 75, part: inst('ADDI', 2, 0, 255), module: 'sched' },
        { addr: 76, part: inst('JNZ', 2, 0, 79), module: 'sched' },
        { addr: 77, part: inst('LOAD', 0, 0, 232), module: 'sched' },
        { addr: 78, part: inst('JNZ', 0, 0, 82), module: 'sched' },
        { addr: 79, part: inst('LOAD', 2, 0, 216), module: 'sched' },
        { addr: 80, part: inst('JNZ', 2, 0, 30), module: 'sched' },
        { addr: 81, part: inst('HALT', 0, 0, 0), module: 'sched' },
        { addr: 82, part: inst('STOR', 0, 0, 232), module: 'restore_ctx' },
        { addr: 83, part: inst('ADDI', 0, 0, 1), module: 'restore_ctx' },
        { addr: 84, part: inst('STOR', 0, 0, 246), module: 'restore_ctx' },
        { addr: 85, part: inst('POP', 3, 0, 0), module: 'restore_ctx' },
        { addr: 86, part: inst('POP', 1, 0, 0), module: 'restore_ctx' },
        { addr: 87, part: inst('POP', 2, 0, 0), module: 'restore_ctx' },
        { addr: 88, part: inst('POP', 0, 0, 0), module: 'restore_ctx' },
        { addr: 89, part: inst('STOR', 0, 3, 244), module: 'restore_ctx' },
        { addr: 90, part: inst('ADD', 3, 2, 0), module: 'restore_ctx' },
        { addr: 91, part: inst('ADDI', 2, 0, 254), module: 'restore_ctx' },
        { addr: 92, part: inst('STOR', 0, 2, 235), module: 'restore_ctx' },
        { addr: 93, part: inst('LDI', 2, 0, 1), module: 'restore_ctx' },
        { addr: 94, part: inst('STOR', 0, 2, 250), module: 'restore_ctx' },
        { addr: 95, part: inst('ADDI', 3, 0, 255), module: 'restore_ctx' },
        { addr: 96, part: inst('STR', 1, 3, 0), module: 'restore_ctx' },
        { addr: 97, part: inst('ADDI', 3, 0, 255), module: 'restore_ctx' },
        { addr: 98, part: inst('STR', 0, 3, 0), module: 'restore_ctx' },
        { addr: 99, part: inst('LDI', 2, 0, 0), module: 'restore_ctx' },
        { addr: 100, part: inst('STOR', 0, 2, 250), module: 'restore_ctx' },
        { addr: 101, part: inst('POP', 1, 0, 0), module: 'restore_ctx' },
        { addr: 102, part: inst('POP', 2, 0, 0), module: 'restore_ctx' },
        { addr: 103, part: inst('POP', 3, 0, 0), module: 'restore_ctx' },
        { addr: 104, part: inst('LDI', 0, 0, 26), module: 'restore_ctx' },
        { addr: 105, part: inst('STOR', 0, 0, 243), module: 'restore_ctx' },
        { addr: 106, part: inst('LOAD', 0, 0, 235), module: 'restore_ctx' },
        { addr: 107, part: inst('JNZ', 0, 0, 27), module: 'restore_ctx' },
      ],
      rows: [
        { addr: 0, slotId: 'line_0', locked: true, fixedPart: inst('LDI', 0, 0, 64), label: 'Boot：LIMIT=64' },
        { addr: 1, slotId: 'line_1', locked: true, fixedPart: inst('STOR', 0, 0, 245), label: 'Boot：MMU_LIMIT ← 64' },
        { addr: 2, slotId: 'line_2', locked: true, fixedPart: inst('LDI', 0, 0, 216), label: 'Boot：PCB0(プロセスA)を起動' },
        { addr: 3, slotId: 'line_3', locked: true, fixedPart: inst('JNZ', 0, 0, 82), label: 'Boot：restore_ctx(82番)へ!' },
        { addr: 8, slotId: 'line_8', locked: true, fixedPart: inst('JNZ', 0, 0, 41), label: '[0x08] 通常SYSCALL(41番)へ' },
        { addr: 9, slotId: 'line_9', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[0x08] vDSO降格 IRET' },
        { addr: 12, slotId: 'line_12', locked: true, fixedPart: inst('HALT', 0, 0, 0), label: '[0x0C FAULT] 安全停止' },
        { addr: 16, slotId: 'line_16', ideal: idOf('LOAD', 1, 0, 241), label: '① KB[241=0xF1] から1文字読込 (空なら0)', placeholder: 'LOAD R1, [241]' },
        { addr: 17, slotId: 'line_17', ideal: idOf('JNZ', 1, 0, 21), label: '② キー有(R1≠0)なら21番 IRET で即返却!', placeholder: 'JNZ R1, 21' },
        { addr: 18, slotId: 'line_18', ideal: idOf('LDI', 0, 0, 2), label: '③ キー空！状態 2 (WAIT_IO) を準備', placeholder: 'LDI R0, 2' },
        { addr: 19, slotId: 'line_19', ideal: idOf('STOR', 0, 0, 216), label: '④ PCB0.state[216] ← 2 (WAIT_IOへブロック!)', placeholder: 'STOR R0, [216]' },
        { addr: 20, slotId: 'line_20', locked: true, fixedPart: inst('JNZ', 0, 0, 22), label: '[read] 退避してスケジューラへ譲る (Bを実行!)' },
        { addr: 21, slotId: 'line_21', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[read] キー有の即時復帰 IRET' },
        { addr: 30, slotId: 'line_30', locked: true, fixedPart: inst('LDI', 3, 0, 7), label: '[wake] 補助定数 R3 ← 7 (≠0)' },
        { addr: 31, slotId: 'line_31', locked: true, fixedPart: inst('LOAD', 0, 0, 216), label: '[wake] PCB0.state を確認' },
        { addr: 32, slotId: 'line_32', locked: true, fixedPart: inst('ADDI', 0, 0, 254), label: '[wake] state−2 (WAIT_IOなら0)' },
        { addr: 33, slotId: 'line_33', locked: true, fixedPart: inst('JNZ', 0, 0, 67), label: '[wake] 待機中でなければスケジューラ(67)へ' },
        { addr: 34, slotId: 'line_34', ideal: idOf('LOAD', 0, 0, 241), label: '⑤ WAIT_IO中！KB[241] の遅延キー到着を確認', placeholder: 'LOAD R0, [241]' },
        { addr: 35, slotId: 'line_35', ideal: idOf('JNZ', 0, 0, 37), label: '⑥ キー到着(R0≠0)なら起床処理(37番)へ!', placeholder: 'JNZ R0, 37' },
        { addr: 36, slotId: 'line_36', locked: true, fixedPart: inst('JNZ', 3, 0, 67), label: '[wake] 未着→Aは眠らせたままスケジューラへ!' },
        { addr: 37, slotId: 'line_37', ideal: idOf('STOR', 0, 0, 221), label: '⑦ 到着キーを PCB0.r1[221] へ配達!', placeholder: 'STOR R0, [221]' },
        { addr: 38, slotId: 'line_38', locked: true, fixedPart: inst('LDI', 0, 0, 1), label: '[wake] 起床状態 1 (READY) を準備' },
        { addr: 39, slotId: 'line_39', ideal: idOf('STOR', 0, 0, 216), label: '⑧ PCB0.state[216] ← 1 (READYへ起床!)', placeholder: 'STOR R0, [216]' },
        { addr: 40, slotId: 'line_40', locked: true, fixedPart: inst('JNZ', 0, 0, 67), label: '[wake] スケジューラ(67番)へ合流!' },
      ],
    },
    plainGoal: 'キーボード空の read() でプロセスAを WAIT_IO(2) へ休眠させてプロセスBを走らせ、遅延キー到着で PCB0.r1 へ文字を配達して READY(1) へ起こすブロッキングI/O待機キューを8命令で実装しよう！',
    beginnerNote:
      'プロセスAは2回連続で SYS_READ を呼びます！ 1回目はキーボード 0xF1（241番地）が空なので 18〜19番地で PCB0.state[216] ← 2（WAIT_IO）にして眠り、その間にプロセスBが「B1」を出力します。140サイクル目に遅延キー「K」と「!」が到着すると、34〜39番地の起床チェックが「K」を PCB0.r1[221] へ配達して state ← 1（READY）へ復帰！ 続く2回目の SYS_READ ではすでに「!」がキューにあるため、17番地の JNZ R1, 21 で眠らず即 IRET して最速応答します！',
    introDialogue: [
      {
        speaker: 'mina',
        showIncident: true,
        text: '主任さん、対話端末の試作で困ったことが起きたよ！ オペレーターの入力を待つプロセスAが、まだ誰もキーを押していないのにずっとキーボード 0xF1 を覗き続けて CPU を独り占めしちゃうの──そのせいで裏の電力監視プロセスBまで遅くなっちゃうんだ！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'OSのプロセス状態遷移：ブロッキング read() ＆ WAIT_IO（動く図解）',
          title: '⌨️ KB空 → Aを WAIT_IO(2) で休眠させBが稼働 → 遅延キー到着で READY(1) 起床！',
          anim: 'ch6_wait_io',
          rule: 'キーが有れば即 IRET、空なら state←2(WAIT_IO) で休眠！ 到着時は PCB0.r1[221] へ配達して state←1(READY) へ起こせ！',
          accent: '#52c8ff',
        },
        text: 'そこで本物の UNIX が導入した第3のプロセス状態が【WAIT_IO（状態番号 2）】だ！ 第5章までは 0=EXITED と 1=READY しかなかったが、入力待ちのプロセスを「2=WAIT_IO」にしてスケジューラの順番から外して眠らせれば、CPU は 100% プロセスB の仕事に使える。そして遅れてキーボードに文字が届いた瞬間、カーネルが PCB0.r1 へ文字を届けて state を 1=READY へ戻して起こしてやるのだ！',
      },
      {
        speaker: 'hako',
        text: '『しかも2文字目の「!」はすでにキューへ到着済みだ。17番地の高速パス（JNZ R1, 21）を正しく書けば、2回目の read() は眠らず IRET で即座に返せる──「待つときは眠り、あるときは即返す」プロの I/O 制御を決めろ！』',
      },
    ],
    outroDialogue: [
      {
        speaker: 'mina',
        text: 'わあっ！！ 最初にプロセスAが眠ったおかげでプロセスBがすかさず「B1」を進めて、140サイクル目に遅延キー「K」「!」が届いた瞬間だけAが目を覚まして「A:K!」、最後にBが「2」を出し切って【B1A:K!2】！！ キーがもっと遅く届く別検証【W34A:Q?】も一発合格だよ！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'モジュール図鑑へ登録：WAIT_IO（ブロッキングI/O待機キュー）',
          title: '⌨️ READY(1) → WAIT_IO(2) → READY(1) → EXITED(0) の完全な状態遷移！',
          anim: 'ch6_wait_io',
          rule: 'CPUを空回りさせない待機キューが完成！ 次は子が別バイナリへ変身し親が待つ【EXEC_WAIT】だ！',
          accent: '#52c8ff',
        },
        text: '素晴らしい！ プロセスAの PCB0.state[216] が見事に「2(WAIT_IO) → 1(READY) → 0(EXITED)」と遷移し、2文字目の「!」は眠らず高速パスで受け取れた証拠までバッチリだ！ さあ次はいよいよ UNIX プロセスモデルの完成形──子プロセスがディスクから別プログラムへ変身する【exec()】と、親が子の終了を待つ【wait()】を組み上げよう！',
      },
    ],
    hints: [
      '【前半：SYS_READ（16〜19番地）】16: LOAD R1, [241] でキーボード 0xF1 から1文字読み、17: JNZ R1, 21 で文字があれば即 21番の IRET へ飛びます！ 空（R1=0）なら 18: LDI R0, 2 で WAIT_IO 状態を準備し、19: STOR R0, [216] で PCB0.state を 2 にして眠らせます！',
      '【後半：I/O起床チェック（34〜39番地）】31〜33番地で PCB0.state == 2 が確認されたあと、34: LOAD R0, [241] で遅延キーの到着を確認し、35: JNZ R0, 37 で届いていれば起床処理へ！ 37: STOR R0, [221] で受け取った文字を PCB0.r1 へ配達し、38番地で R0=1 がセットされるので 39: STOR R0, [216] で PCB0.state を 1（READY）へ起こします！',
      '【全8行の答え】16: LOAD R1, [241] ／ 17: JNZ R1, 21 ／ 18: LDI R0, 2 ／ 19: STOR R0, [216] ／ 34: LOAD R0, [241] ／ 35: JNZ R0, 37 ／ 37: STOR R0, [221] ／ 39: STOR R0, [216]',
    ],
    tests: [],
    rewardChip: {
      id: 'CH6_WAIT_IO',
      name: 'WAIT_IO',
      color: '#1b6d96',
      accent: '#52c8ff',
      description: '空キーボード読込でWAIT_IO(2)へ休眠し遅延キー到着で自動起床させるブロッキングI/O待機キュー',
      isLabReward: true,
    },
    codexUnlock: ['unix_wait_io'],
  },

  // =========================================================================
  // STAGE 65: EXEC_WAIT (ACT XIV)
  // =========================================================================
  {
    id: 'stage_65',
    number: 65,
    act: 14,
    chapter: 6,
    code: '65',
    kind: 'ark8_os_program',
    minDataAddr: 220,
    title: '別プログラムへ変身せよ・fork → exec → 親 wait 回収',
    revealedTitle: 'プロセス置換 exec() ＆ 親待機 wait()（EXEC_WAIT）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・ディスク実行イメージ（0x80 / 0xB0）＆ Bank 1 子砂場',
      trouble: 'fork() は親の分身を作るだけなので、シェルからディスク上の別コマンドを起動できない！ しかも子が実行中に親シェルが勝手に次のプロンプトを出したら画面がぐちゃぐちゃになる！',
      condition: 'SYS_WAIT（16〜17番地）で親を WAIT_CHILD(3) へ眠らせ、SYS_EXEC（30・34・41・43番地）でディスク R1 から子砂場 0x80 を新バイナリで丸ごと置換して EPC=0・SP=44 へ初期化し、SYS_EXIT（49〜50番地）で子終了時に待機親を READY(1) へ起こせ！（PEX!>OK ＆ PHI>OK）',
      shortRule: 'wait(16..17): LDI R0,3 → STOR R0,[220] ／ exec(30,34,41,43): STOR R1,[248] → STOR R0,[250] → STOR R3,[230] → STOR R0,[231] ／ exit(49..50): LDI R1,1 → STOR R1,[220]！',
      stakes: 'UNIX シェルが外部コマンドを起動して完了を待つ根幹パターン「fork → exec → wait」を実機シリコン上で完結させる',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      bankedRam: true,
      goalTitle: '目標：親が fork→wait で眠る間に子がディスクから別バイナリへ exec 置換＆実行し、子終了で親を起床回収せよ！（PEX!>OK ＆ PHI>OK）',
      targetCrt: 'PEX!>OK',
      altCrt: 'PHI>OK',
      maxCycles: 680,
      memInspectorPreset: 'exec_wait',
      kernelMeta: {
        pcb0Addr: 220,
        pcb1Addr: 228,
        curPcbAddr: 236,
        vdsoPc: 22,
        sandboxLimit: 64,
        showBankReg: true,
        showDiskPtr: true,
        procLabels: ['PID 0 (親シェル 0x40)', 'PID 1 (子exec 0x80)'],
      },
      sectionHeaders: {
        0: { title: '🔒 0x00 BOOT（親プロセス直接起動・固定）', cls: 'vec-locked' },
        8: { title: '🔒 0x08 SYSCALL 入口 ＆ 0x0C FAULT（固定）', cls: 'vec-locked' },
        16: { title: '⏳ SYS_WAIT 親待機（①〜② 2命令を実装！）', cls: 'vec-syscall' },
        30: { title: '💿 SYS_EXEC ディスク展開＆同一PID置換（③〜⑥ 4命令を実装！）', cls: 'vec-boot' },
        46: { title: '🔔 SYS_EXIT 待機親の起床回収（⑦〜⑧ 2命令を実装！）', cls: 'vec-irq' },
      },
      initialRam: {
        220: 1, 221: 64, 222: 0, 223: 44, 224: 0, 225: 0, 226: 0, 227: 0,
        228: 0, 229: 128, 230: 0, 231: 44, 232: 0, 233: 0, 234: 0, 235: 0,
        236: 220,
      },
      userPrograms: [
        { name: 'PARENT_SHELL', baseAddr: 0x40, vdsoPc: 22, instructions: makeStage65Parent(0x80) },
      ],
      altUserPrograms: [
        { name: 'PARENT_SHELL_ALT', baseAddr: 0x40, vdsoPc: 22, instructions: makeStage65Parent(0xb0) },
      ],
      diskFs: {
        binaries: [{ addr: 0x80, withLenHeader: true, instructions: makePrintStrUser('EX!') }],
      },
      altDiskFs: {
        binaries: [{ addr: 0xb0, withLenHeader: true, instructions: makePrintStrUser('HI') }],
      },
      kernelLib: [
        // sched_next head (PC 4..7)
        { addr: 4, part: inst('LOAD', 1, 0, 236), module: 'sched' },
        { addr: 5, part: inst('LDI', 0, 0, 192), module: 'sched' },
        { addr: 6, part: inst('SUB', 0, 1, 0), module: 'sched' },
        { addr: 7, part: inst('JNZ', 0, 0, 68), module: 'sched' },
        // restore_ctx final tail (PC 10..11)
        { addr: 10, part: inst('STOR', 0, 2, 250), module: 'restore_ctx' },
        { addr: 11, part: inst('JNZ', 3, 0, 20), module: 'restore_ctx' },
        // wait_save (PC 13..15 -> player SYS_WAIT 16)
        { addr: 13, part: inst('LOAD', 0, 0, 247), module: 'wait' },
        { addr: 14, part: inst('STOR', 0, 0, 222), module: 'wait' },
        { addr: 15, part: inst('LDI', 0, 0, 44), module: 'wait' },
        // vDSO gate (PC 20..21 -> EPC=22 -> User PC 22: POP R0; RET)
        { addr: 20, part: inst('LDI', 0, 0, 0), module: 'vdso' },
        { addr: 21, part: inst('SYSCALL', 0, 0, 0), module: 'vdso' },
        // exec_prep (PC 22..26 -> saves dirty SP=43 & EPC=10 into PCB1 -> player SYS_EXEC 30)
        { addr: 22, part: inst('LOAD', 0, 0, 246), module: 'exec' },
        { addr: 23, part: inst('STOR', 0, 0, 231), module: 'exec' },
        { addr: 24, part: inst('LOAD', 0, 0, 247), module: 'exec' },
        { addr: 25, part: inst('STOR', 0, 0, 230), module: 'exec' },
        { addr: 26, part: inst('JNZ', 0, 0, 30), module: 'exec' },
        // restore_ctx mid-tail (PC 27..29 -> PC 10)
        { addr: 27, part: inst('STR', 0, 3, 0), module: 'restore_ctx' },
        { addr: 28, part: inst('LDI', 2, 0, 0), module: 'restore_ctx' },
        { addr: 29, part: inst('JNZ', 3, 0, 10), module: 'restore_ctx' },
        // SYSCALL dispatch (PC 52..67)
        { addr: 52, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 53, part: inst('JNZ', 0, 0, 57), module: 'syscall' },
        { addr: 54, part: inst('STOR', 0, 1, 240), module: 'syscall' },
        { addr: 55, part: inst('LDI', 0, 0, 1), module: 'syscall' },
        { addr: 56, part: inst('IRET', 0, 0, 0), module: 'syscall' },
        { addr: 57, part: inst('ADDI', 0, 0, 254), module: 'syscall' },
        { addr: 58, part: inst('JNZ', 0, 0, 62), module: 'syscall' },
        { addr: 59, part: inst('LOAD', 1, 0, 236), module: 'exit' },
        { addr: 60, part: inst('STR', 0, 1, 0), module: 'exit' },
        { addr: 61, part: inst('JNZ', 1, 0, 46), module: 'exit' },
        { addr: 62, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 63, part: inst('JNZ', 0, 0, 65), module: 'syscall' },
        { addr: 64, part: inst('JNZ', 1, 0, 93), module: 'syscall' },
        { addr: 65, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 66, part: inst('JNZ', 0, 0, 22), module: 'syscall' },
        { addr: 67, part: inst('JNZ', 1, 0, 13), module: 'syscall' },
        // sched_next body (PC 68..75 -> falls into 76 restore_ctx if cur READY!)
        { addr: 68, part: inst('LDR', 2, 0, 0), module: 'sched' },
        { addr: 69, part: inst('ADDI', 2, 0, 255), module: 'sched' },
        { addr: 70, part: inst('JNZ', 2, 0, 72), module: 'sched' },
        { addr: 71, part: inst('JNZ', 0, 0, 76), module: 'sched' },
        { addr: 72, part: inst('LDR', 2, 1, 0), module: 'sched' },
        { addr: 73, part: inst('ADDI', 2, 0, 255), module: 'sched' },
        { addr: 74, part: inst('JNZ', 2, 0, 12), module: 'sched' },
        { addr: 75, part: inst('LOAD', 0, 0, 236), module: 'sched' },
        // restore_ctx (PC 76..92 -> PC 27..29 -> PC 10..11 -> vDSO 20)
        { addr: 76, part: inst('STOR', 0, 0, 236), module: 'restore_ctx' },
        { addr: 77, part: inst('ADDI', 0, 0, 1), module: 'restore_ctx' },
        { addr: 78, part: inst('STOR', 0, 0, 246), module: 'restore_ctx' },
        { addr: 79, part: inst('POP', 3, 0, 0), module: 'restore_ctx' },
        { addr: 80, part: inst('POP', 1, 0, 0), module: 'restore_ctx' },
        { addr: 81, part: inst('POP', 2, 0, 0), module: 'restore_ctx' },
        { addr: 82, part: inst('POP', 0, 0, 0), module: 'restore_ctx' },
        { addr: 83, part: inst('STOR', 0, 3, 244), module: 'restore_ctx' },
        { addr: 84, part: inst('ADD', 3, 2, 0), module: 'restore_ctx' },
        { addr: 85, part: inst('ADDI', 2, 0, 254), module: 'restore_ctx' },
        { addr: 86, part: inst('STOR', 0, 2, 246), module: 'restore_ctx' },
        { addr: 87, part: inst('LDI', 2, 0, 1), module: 'restore_ctx' },
        { addr: 88, part: inst('STOR', 0, 2, 250), module: 'restore_ctx' },
        { addr: 89, part: inst('ADDI', 3, 0, 255), module: 'restore_ctx' },
        { addr: 90, part: inst('STR', 1, 3, 0), module: 'restore_ctx' },
        { addr: 91, part: inst('ADDI', 3, 0, 255), module: 'restore_ctx' },
        { addr: 92, part: inst('JNZ', 3, 0, 27), module: 'restore_ctx' },
        // fork_impl (PC 93..109: clones 48B Bank 1 0x40->0x80, returns R0=1 to Parent!)
        { addr: 93, part: inst('LOAD', 0, 0, 247), module: 'fork' },
        { addr: 94, part: inst('STOR', 0, 0, 230), module: 'fork' },
        { addr: 95, part: inst('LDI', 0, 0, 1), module: 'fork' },
        { addr: 96, part: inst('STOR', 0, 0, 228), module: 'fork' },
        { addr: 97, part: inst('STOR', 0, 0, 250), module: 'fork' },
        { addr: 98, part: inst('LDI', 1, 0, 64), module: 'fork' },
        { addr: 99, part: inst('STOR', 0, 1, 246), module: 'fork' },
        { addr: 100, part: inst('LDI', 2, 0, 128), module: 'fork' },
        { addr: 101, part: inst('LDI', 3, 0, 48), module: 'fork' },
        { addr: 102, part: inst('POP', 0, 0, 0), module: 'fork' },
        { addr: 103, part: inst('STR', 0, 2, 0), module: 'fork' },
        { addr: 104, part: inst('ADDI', 2, 0, 1), module: 'fork' },
        { addr: 105, part: inst('ADDI', 3, 0, 255), module: 'fork' },
        { addr: 106, part: inst('JNZ', 3, 0, 102), module: 'fork' },
        { addr: 107, part: inst('STOR', 0, 3, 250), module: 'fork' },
        { addr: 108, part: inst('LDI', 0, 0, 1), module: 'fork' },
        { addr: 109, part: inst('IRET', 0, 0, 0), module: 'fork' },
      ],
      rows: [
        { addr: 0, slotId: 'line_0', locked: true, fixedPart: inst('LDI', 0, 0, 64), label: 'Boot：BASE=64 / LIMIT=64' },
        { addr: 1, slotId: 'line_1', locked: true, fixedPart: inst('STOR', 0, 0, 244), label: 'Boot：MMU_BASE[244] ← 64' },
        { addr: 2, slotId: 'line_2', locked: true, fixedPart: inst('STOR', 0, 0, 245), label: 'Boot：MMU_LIMIT[245] ← 64' },
        { addr: 3, slotId: 'line_3', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: 'Boot：親プロセス(PC=0)へ降格起動!' },
        { addr: 8, slotId: 'line_8', locked: true, fixedPart: inst('JNZ', 0, 0, 52), label: '[0x08] 通常SYSCALL(52番)へ' },
        { addr: 9, slotId: 'line_9', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[0x08] vDSO降格 IRET' },
        { addr: 12, slotId: 'line_12', locked: true, fixedPart: inst('HALT', 0, 0, 0), label: '[0x0C FAULT / 全終了] 安全停止' },
        { addr: 16, slotId: 'line_16', ideal: idOf('LDI', 0, 0, 3), label: '① 待機状態 3 (WAIT_CHILD) を準備', placeholder: 'LDI R0, 3' },
        { addr: 17, slotId: 'line_17', ideal: idOf('STOR', 0, 0, 220), label: '② 親PCB0.state[220] ← 3（子終了まで眠る!）', placeholder: 'STOR R0, [220]' },
        { addr: 18, slotId: 'line_18', locked: true, fixedPart: inst('JNZ', 0, 0, 4), label: '[wait] スケジューラ(4番)へ譲り子を実行!' },
        { addr: 30, slotId: 'line_30', ideal: idOf('STOR', 0, 1, 248), label: '③ DISK_PTR[248=0xF8] ← R1（バイナリ先頭へ!）', placeholder: 'STOR R1, [248]' },
        { addr: 31, slotId: 'line_31', locked: true, fixedPart: inst('LOAD', 3, 0, 242), label: '[exec] ディスク先頭のバイト長を R3 へ読込' },
        { addr: 32, slotId: 'line_32', locked: true, fixedPart: inst('LDI', 2, 0, 128), label: '[exec] 展開先 R2 ← 子砂場 0x80(128)' },
        { addr: 33, slotId: 'line_33', locked: true, fixedPart: inst('LDI', 0, 0, 1), label: '[exec] Bank 1 切替フラグ 1 を準備' },
        { addr: 34, slotId: 'line_34', ideal: idOf('STOR', 0, 0, 250), label: '④ RAM_BANK[250=0xFA] ← 1（ユーザーBank 1へ!）', placeholder: 'STOR R0, [250]' },
        { addr: 35, slotId: 'line_35', locked: true, fixedPart: inst('LOAD', 0, 0, 242), label: '[exec] DISK[242] から1バイト読込' },
        { addr: 36, slotId: 'line_36', locked: true, fixedPart: inst('STR', 0, 2, 0), label: '[exec] 子砂場 ram1[R2] へプログラム置換書込!' },
        { addr: 37, slotId: 'line_37', locked: true, fixedPart: inst('ADDI', 2, 0, 1), label: '[exec] 書込先 R2++' },
        { addr: 38, slotId: 'line_38', locked: true, fixedPart: inst('ADDI', 3, 0, 255), label: '[exec] 残りバイト数 R3--' },
        { addr: 39, slotId: 'line_39', locked: true, fixedPart: inst('JNZ', 3, 0, 35), label: '[exec] 全バイト展開ループ(35番へ)' },
        { addr: 40, slotId: 'line_40', locked: true, fixedPart: inst('STOR', 0, 3, 250), label: '[exec] RAM_BANK ← 0（Bank 0カーネル復帰）' },
        { addr: 41, slotId: 'line_41', ideal: idOf('STOR', 0, 3, 230), label: '⑤ 子PCB1.epc[230] ← 0（新プログラムPC=0へ!）', placeholder: 'STOR R3, [230]' },
        { addr: 42, slotId: 'line_42', locked: true, fixedPart: inst('LDI', 0, 0, 44), label: '[exec] 新ユーザースタック初期値 44 を準備' },
        { addr: 43, slotId: 'line_43', ideal: idOf('STOR', 0, 0, 231), label: '⑥ 子PCB1.sp[231] ← 44（スタック初期化!）', placeholder: 'STOR R0, [231]' },
        { addr: 44, slotId: 'line_44', locked: true, fixedPart: inst('LDI', 0, 0, 228), label: '[exec] 同一PID(PCB1)を選択' },
        { addr: 45, slotId: 'line_45', locked: true, fixedPart: inst('JNZ', 0, 0, 76), label: '[exec] restore_ctx(76番)で新プログラム起動!' },
        { addr: 46, slotId: 'line_46', locked: true, fixedPart: inst('LOAD', 0, 0, 220), label: '[exit] 親PCB0.state を確認' },
        { addr: 47, slotId: 'line_47', locked: true, fixedPart: inst('ADDI', 0, 0, 253), label: '[exit] state−3 (WAIT_CHILDなら0)' },
        { addr: 48, slotId: 'line_48', locked: true, fixedPart: inst('JNZ', 0, 0, 4), label: '[exit] 待機親でなければスケジューラ(4番)へ' },
        { addr: 49, slotId: 'line_49', ideal: idOf('LDI', 1, 0, 1), label: '⑦ 起床状態 1 (READY) を R1 へ準備', placeholder: 'LDI R1, 1' },
        { addr: 50, slotId: 'line_50', ideal: idOf('STOR', 0, 1, 220), label: '⑧ 親PCB0.state[220] ← 1（親を起こして回収!）', placeholder: 'STOR R1, [220]' },
        { addr: 51, slotId: 'line_51', locked: true, fixedPart: inst('JNZ', 1, 0, 4), label: '[exit] スケジューラ(4番)へ→親が再開!' },
      ],
    },
    plainGoal: '親を WAIT_CHILD(3) で眠らせる SYS_WAIT、子プロセスを同一PIDのままディスク上の別バイナリへ置換し EPC=0・SP=44 へ初期化する SYS_EXEC、そして子終了時に待機親を READY(1) へ起こす回収処理を8命令で実装しよう！',
    beginnerNote:
      '親プロセスは「P」を出して fork() するとすぐ SYS_WAIT で眠り、子プロセスはわざと PUSH R0 でスタックを汚した（SP=43）あとで SYS_EXEC(R1=ディスク番地) を呼びます！ SYS_EXEC はディスク 0x80（別検証では 0xB0）から新バイナリを Bank 1 の子砂場 0x80 へ展開し、古い実行位置と汚れたスタックを捨てて PCB1.epc[230]←0・PCB1.sp[231]←44 にリセットします！ 子が「EX!」を出して終了した瞬間だけ親が目を覚まし、「>OK」を続けて出力します！',
    introDialogue: [
      {
        speaker: 'kai',
        showIncident: true,
        text: 'おい主任、いよいよ対話シェルが見えてきたぜ！ ただ1つ不思議なんだが──UNIX のシェルって、なんで新しいコマンドを実行するのに「まず fork() で自分自身のコピーを作ってから、別プログラムへ入れ替える」っていう二段構えにするんだ？',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'UNIXプロセスモデルの核心：fork → exec → wait の三位一体（動く図解）',
          title: '💿 親 wait(状態3)で待機 → 子 exec で同一PIDのまま別バイナリへ変身 → 終了で親起床！',
          anim: 'ch6_exec_wait',
          rule: '親を WAIT_CHILD(3) へ眠らせ、子はディスク R1 から Bank 1 へ上書き＆EPC=0・SP=44 初期化！ 子終了時に親を READY(1) へ起こせ！',
          accent: '#52c8ff',
        },
        text: '最高の質問だ、カイ！ 「プロセスを増やす（fork）」と「中身をディスクの別プログラムへ入れ替える（exec）」を分けたおかげで、親シェル自身は1バイトも壊れずに生き残り、子だけが変身して仕事をして消えられるのだ！ しかも親は【SYS_WAIT（状態 3=WAIT_CHILD）】で子が完全に終わるまで静かに眠り、子が SYS_EXIT した瞬間に目を覚まして次の仕事へ進める──この3つが揃って ACT XIV『UNIXプロセスモデル』は完成だ！',
      },
      {
        speaker: 'ren',
        text: '『しかも今回の子プロセス、exec の直前にわざと PUSH でスタック SP を 44→43 に汚してるよ！ 変身するときに EPC=0 だけじゃなく SP=44 もまっさらへ初期化するのが本物の exec() の鉄則だね！』',
      },
    ],
    outroDialogue: [
      {
        speaker: 'kai',
        text: 'うおおお！！ 親が「P」を出して眠り、子がディスク 0x80 の別バイナリへ変身して「EX!」、子が終了した瞬間に親が起きて「>OK」──ぴったり【PEX!>OK】！！ 別ディスク 0xB0 の「HI」へ変身する【PHI>OK】も、子PCB1.sp=44 の初期化まで完全合格だ！！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'モジュール図鑑へ登録：EXEC_WAIT（ACT XIV 完結！）',
          title: '💿 fork・WAIT_IO・exec・wait ── UNIXプロセスモデル完全制覇！',
          anim: 'ch6_exec_wait',
          rule: 'プロセス層は完成だ！ いよいよ最終幕 ACT XV：名前つきファイルシステム【FS_INODE】と対話シェル【arksh】へ！',
          accent: '#52c8ff',
        },
        text: '見事だ！ これにて ACT XIV『UNIXプロセスモデル』は100%完結だ！ だが今はまだ、子が「ディスク 0x80 番地」と生アドレスを直指定しているな？ いよいよ最終幕 ACT XV──人間が「log」「sos」「cat」と名前で呼べる【UNIXファイルシステム（ディレクトリ＆inode＆FD表）】を創り上げよう！',
      },
    ],
    hints: [
      '【①〜② SYS_WAIT（16〜17番地）】親を「子終了待ち（WAIT_CHILD=3）」にして眠らせます：16: LDI R0, 3 ／ 17: STOR R0, [220]（PCB0.state←3、直後の18番地でスケジューラへ譲り子が動きます！）',
      '【③〜⑥ SYS_EXEC（30・34・41・43番地）】30: STOR R1, [248] でディスク先頭 DPTR を R1（0x80/0xB0）へ合わせ、34: STOR R0, [250] で Bank 1 へ切替！ 展開ループ後 R3=0 かつ Bank 0 復帰済みなので 41: STOR R3, [230]（PCB1.epc←0）、42番地で R0=44 が準備済みなので 43: STOR R0, [231]（PCB1.sp←44）で新プログラムを初期化します！',
      '【⑦〜⑧ SYS_EXIT 起床（49〜50番地）＆全8行】子が終了し親が WAIT_CHILD(3) なら、49: LDI R1, 1 ／ 50: STOR R1, [220] で親を READY(1) へ起こします！ 答え：16: LDI R0, 3 ／ 17: STOR R0, [220] ／ 30: STOR R1, [248] ／ 34: STOR R0, [250] ／ 41: STOR R3, [230] ／ 43: STOR R0, [231] ／ 49: LDI R1, 1 ／ 50: STOR R1, [220]',
    ],
    tests: [],
    rewardChip: {
      id: 'CH6_EXEC_WAIT',
      name: 'EXEC_WAIT',
      color: '#1b6d96',
      accent: '#52c8ff',
      description: '同一PIDのままディスク上の別バイナリへ置換するexec()と子終了まで親を眠らせるwait()回収機構',
      isLabReward: true,
    },
    codexUnlock: ['unix_exec_wait'],
  },

  // =========================================================================
  // ACT XV — UNIX FILESYSTEM & ARKSH GRAND FINALE (STAGES 66–68)
  // =========================================================================
  {
    id: 'stage_66',
    number: 66,
    act: 15,
    chapter: 6,
    code: '66',
    kind: 'ark8_os_program',
    minDataAddr: 208,
    title: '名前で記憶を呼べ・ディレクトリ → inode → FD表 open()',
    revealedTitle: 'UNIXミニFS open() ＆ inode解決（FS_INODE）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・ディスク Mini-FS（0x00 Dir / 0x20 Inode / 0x40 Data）＆ FD表（208..215）',
      trouble: 'アーク2の農業種子目録・アーク5の気象ログ・ホライズンの設定ファイルが急増し、0x40 や 0x50 といった生ディスク番地の手動管理が限界に達した！',
      condition: 'SYS_OPEN（17〜35番地）でディレクトリ検索結果 R1（inode番号）を検証し、0 なら未登録エラー 255（ENOENT）を返却、見つかれば Inode表（0x20 + id×4）から size と blockAddr を読み出して空き FD枠（FD 0 / FD 1）へ登録し、汚れている offset を 0 初期化せよ！（LOG1:E ＆ SOS9!:E）',
      shortRule: '17..18: JNZ R1,20 → LDI R0,255 ／ 22..25: ADDI R1,34 → STOR R1,[248] → LOAD R1,[242] → LOAD R2,[242] ／ 30,35: STR R2,[R3] → STR R2,[R3]！',
      stakes: 'ファイル名から inode とデータブロックを辿りカーネル FD 表へ結ぶ、UNIX ファイルシステムの心臓 open() を誕生させる',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      bankedRam: true,
      goalTitle: '目標：open()でディレクトリ→inode→データブロックを辿り、空きFD表へ登録＆未登録ファイルは 255(0xFF) で拒否せよ！（LOG1:E ＆ SOS9!:E）',
      targetCrt: 'LOG1:E',
      altCrt: 'SOS9!:E',
      maxCycles: 450,
      memInspectorPreset: 'fs_inode',
      kernelMeta: {
        fdTableAddr: 208,
        fdSlotSize: 4,
        fdCount: 2,
        dirBase: 0x00,
        inodeBase: 0x20,
        dataBase: 0x40,
        showDiskPtr: true,
      },
      sectionHeaders: {
        0: { title: '🔒 0x00 BOOT ＆ 0x08 SYSCALL 入口（固定）', cls: 'vec-locked' },
        16: { title: '📂 SYS_OPEN ディレクトリ→Inode→FD表割当（①〜⑧ 8命令を実装！）', cls: 'vec-boot' },
      },
      initialRam: {
        208: 0, 209: 0, 210: 0, 211: 3, // FD 0 free, dirty offset=3!
        212: 0, 213: 0, 214: 0, 215: 3, // FD 1 free, dirty offset=3!
      },
      altInitialRam: {
        208: 1, 209: 0x60, 210: 3, 211: 0, // FD 0 PRE-OCCUPIED -> forces FD 1!
        212: 0, 213: 0, 214: 0, 215: 3,    // FD 1 free, dirty offset=3!
      },
      diskFs: {
        dirEntries: [
          { name: 'log', inodeId: 1 },
          { name: 'sos', inodeId: 2 },
          { name: 'cfg', inodeId: 3 },
        ],
        inodes: [
          { id: 1, used: 1, type: 1, size: 4, blockAddr: 0x40 },
          { id: 2, used: 1, type: 1, size: 5, blockAddr: 0x50 },
          { id: 3, used: 1, type: 1, size: 3, blockAddr: 0x60 },
        ],
        dataBlocks: [
          { addr: 0x40, text: 'LOG1' },
          { addr: 0x50, text: 'SOS9!' },
          { addr: 0x60, text: 'CFG' },
        ],
      },
      altDiskFs: {
        dirEntries: [
          { name: 'cfg', inodeId: 1 },
          { name: 'sos', inodeId: 3 },
          { name: 'log', inodeId: 2 },
        ],
        inodes: [
          { id: 1, used: 1, type: 1, size: 3, blockAddr: 0x60 },
          { id: 2, used: 1, type: 1, size: 4, blockAddr: 0x40 },
          { id: 3, used: 1, type: 1, size: 5, blockAddr: 0x50 },
        ],
        dataBlocks: [
          { addr: 0x40, text: 'LOG1' },
          { addr: 0x50, text: 'SOS9!' },
          { addr: 0x60, text: 'CFG' },
        ],
      },
      userPrograms: [
        { name: 'OPEN_LOG', baseAddr: 0x40, instructions: makeStage66User('log') },
      ],
      altUserPrograms: [
        { name: 'OPEN_SOS', baseAddr: 0x40, instructions: makeStage66User('sos') },
      ],
      kernelLib: [
        { addr: 40, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 41, part: inst('JNZ', 0, 0, 44), module: 'syscall' },
        { addr: 42, part: inst('STOR', 0, 1, 240), module: 'syscall' },
        { addr: 43, part: inst('IRET', 0, 0, 0), module: 'syscall' },
        { addr: 44, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 45, part: inst('JNZ', 0, 0, 48), module: 'syscall' },
        { addr: 46, part: inst('LDI', 0, 0, 1), module: 'syscall' },
        { addr: 47, part: inst('JNZ', 0, 0, 16), module: 'syscall' },
        { addr: 48, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 49, part: inst('JNZ', 0, 0, 80), module: 'syscall' },
        { addr: 50, part: inst('HALT', 0, 0, 0), module: 'exit' },
        // dir_lookup (PC 52..70 + 101..103): returns R1 = inodeId (0 if not found, with R0 = 128 != 0!)
        { addr: 52, part: inst('LDI', 0, 0, 0), module: 'dir_lookup' },
        { addr: 53, part: inst('STOR', 0, 0, 217), module: 'dir_lookup' },
        { addr: 54, part: inst('LOAD', 0, 0, 217), module: 'dir_lookup' },
        { addr: 55, part: inst('STOR', 0, 0, 248), module: 'dir_lookup' },
        { addr: 56, part: inst('ADDI', 0, 0, 4), module: 'dir_lookup' },
        { addr: 57, part: inst('STOR', 0, 0, 217), module: 'dir_lookup' },
        { addr: 58, part: inst('LOAD', 0, 0, 242), module: 'dir_lookup' },
        { addr: 59, part: inst('JNZ', 0, 0, 61), module: 'dir_lookup' },
        { addr: 60, part: inst('JNZ', 1, 0, 101), module: 'dir_lookup' },
        { addr: 61, part: inst('SUB', 0, 1, 0), module: 'dir_lookup' },
        { addr: 62, part: inst('JNZ', 0, 0, 54), module: 'dir_lookup' },
        { addr: 63, part: inst('LOAD', 0, 0, 242), module: 'dir_lookup' },
        { addr: 64, part: inst('SUB', 0, 2, 0), module: 'dir_lookup' },
        { addr: 65, part: inst('JNZ', 0, 0, 54), module: 'dir_lookup' },
        { addr: 66, part: inst('LOAD', 0, 0, 242), module: 'dir_lookup' },
        { addr: 67, part: inst('SUB', 0, 3, 0), module: 'dir_lookup' },
        { addr: 68, part: inst('JNZ', 0, 0, 54), module: 'dir_lookup' },
        { addr: 69, part: inst('LOAD', 1, 0, 242), module: 'dir_lookup' },
        { addr: 70, part: inst('RET', 0, 0, 0), module: 'dir_lookup' },
        // find_free_fd (PC 71..79)
        { addr: 71, part: inst('LOAD', 0, 0, 208), module: 'fd_alloc' },
        { addr: 72, part: inst('JNZ', 0, 0, 76), module: 'fd_alloc' },
        { addr: 73, part: inst('STOR', 0, 0, 216), module: 'fd_alloc' },
        { addr: 74, part: inst('LDI', 3, 0, 208), module: 'fd_alloc' },
        { addr: 75, part: inst('RET', 0, 0, 0), module: 'fd_alloc' },
        { addr: 76, part: inst('LDI', 0, 0, 1), module: 'fd_alloc' },
        { addr: 77, part: inst('STOR', 0, 0, 216), module: 'fd_alloc' },
        { addr: 78, part: inst('LDI', 3, 0, 212), module: 'fd_alloc' },
        { addr: 79, part: inst('RET', 0, 0, 0), module: 'fd_alloc' },
        // read_fd (PC 80..100)
        { addr: 80, part: inst('LDI', 3, 0, 0), module: 'read_fd' },
        { addr: 81, part: inst('ADD', 3, 2, 0), module: 'read_fd' },
        { addr: 82, part: inst('ADD', 3, 3, 0), module: 'read_fd' },
        { addr: 83, part: inst('ADD', 3, 3, 0), module: 'read_fd' },
        { addr: 84, part: inst('ADDI', 3, 0, 209), module: 'read_fd' },
        { addr: 85, part: inst('LDR', 0, 3, 0), module: 'read_fd' },
        { addr: 86, part: inst('ADDI', 3, 0, 1), module: 'read_fd' },
        { addr: 87, part: inst('LDR', 1, 3, 0), module: 'read_fd' },
        { addr: 88, part: inst('ADDI', 3, 0, 1), module: 'read_fd' },
        { addr: 89, part: inst('STOR', 0, 0, 218), module: 'read_fd' },
        { addr: 90, part: inst('LDR', 0, 3, 0), module: 'read_fd' },
        { addr: 91, part: inst('SUB', 1, 0, 0), module: 'read_fd' },
        { addr: 92, part: inst('JNZ', 1, 0, 94), module: 'read_fd' },
        { addr: 93, part: inst('IRET', 0, 0, 0), module: 'read_fd' },
        { addr: 94, part: inst('LOAD', 1, 0, 218), module: 'read_fd' },
        { addr: 95, part: inst('ADD', 1, 0, 0), module: 'read_fd' },
        { addr: 96, part: inst('STOR', 0, 1, 248), module: 'read_fd' },
        { addr: 97, part: inst('LOAD', 1, 0, 242), module: 'read_fd' },
        { addr: 98, part: inst('ADDI', 0, 0, 1), module: 'read_fd' },
        { addr: 99, part: inst('STR', 0, 3, 0), module: 'read_fd' },
        { addr: 100, part: inst('IRET', 0, 0, 0), module: 'read_fd' },
        // dir_lookup not-found tail (PC 101..103): R1=0 (not found), R0=128 (!=0 so ADDI R0,255 != LDI R0,255!)
        { addr: 101, part: inst('LDI', 1, 0, 0), module: 'dir_lookup' },
        { addr: 102, part: inst('LDI', 0, 0, 128), module: 'dir_lookup' },
        { addr: 103, part: inst('RET', 0, 0, 0), module: 'dir_lookup' },
      ],
      rows: [
        { addr: 0, slotId: 'line_0', locked: true, fixedPart: inst('LDI', 0, 0, 64), label: 'Boot：BASE=64 / LIMIT=64' },
        { addr: 1, slotId: 'line_1', locked: true, fixedPart: inst('STOR', 0, 0, 244), label: 'Boot：MMU_BASE[244] ← 64' },
        { addr: 2, slotId: 'line_2', locked: true, fixedPart: inst('STOR', 0, 0, 245), label: 'Boot：MMU_LIMIT[245] ← 64' },
        { addr: 3, slotId: 'line_3', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: 'Boot：ユーザーアプリ起動!' },
        { addr: 8, slotId: 'line_8', locked: true, fixedPart: inst('JNZ', 0, 0, 40), label: '[0x08] SYSCALL分岐(40番)へ' },
        { addr: 9, slotId: 'line_9', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[0x08] 復帰' },
        { addr: 12, slotId: 'line_12', locked: true, fixedPart: inst('HALT', 0, 0, 0), label: '[0x0C FAULT] 安全停止' },
        { addr: 16, slotId: 'line_16', locked: true, fixedPart: inst('CALL', 0, 0, 52), label: '[open] ディレクトリ検索 → R1=inode番号(無ければ0)' },
        { addr: 17, slotId: 'line_17', ideal: idOf('JNZ', 1, 0, 20), label: '① 発見(R1≠0)なら20番のinode参照へ!', placeholder: 'JNZ R1, 20' },
        { addr: 18, slotId: 'line_18', ideal: idOf('LDI', 0, 0, 255), label: '② 未登録エラー ENOENT = 255(0xFF) をセット', placeholder: 'LDI R0, 255' },
        { addr: 19, slotId: 'line_19', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[open] エラー255をユーザーへ返却' },
        { addr: 20, slotId: 'line_20', locked: true, fixedPart: inst('ADD', 1, 1, 0), label: '[inode] R1 ← inodeId × 2' },
        { addr: 21, slotId: 'line_21', locked: true, fixedPart: inst('ADD', 1, 1, 0), label: '[inode] R1 ← inodeId × 4 (1エントリ4B)' },
        { addr: 22, slotId: 'line_22', ideal: idOf('ADDI', 1, 0, 34), label: '③ Inode表(0x20=32)+2(size位置) = +34', placeholder: 'ADDI R1, 34' },
        { addr: 23, slotId: 'line_23', ideal: idOf('STOR', 0, 1, 248), label: '④ DISK_PTR[248=0xF8] ← Inodeのsize位置', placeholder: 'STOR R1, [248]' },
        { addr: 24, slotId: 'line_24', ideal: idOf('LOAD', 1, 0, 242), label: '⑤ DISK[242]から R1 ← inode.size を読込', placeholder: 'LOAD R1, [242]' },
        { addr: 25, slotId: 'line_25', ideal: idOf('LOAD', 2, 0, 242), label: '⑥ 続けて R2 ← inode.blockAddr を読込!', placeholder: 'LOAD R2, [242]' },
        { addr: 26, slotId: 'line_26', locked: true, fixedPart: inst('CALL', 0, 0, 71), label: '[fd] 空きFD枠検索 → R3=FD番地(208/212)' },
        { addr: 27, slotId: 'line_27', locked: true, fixedPart: inst('LDI', 0, 0, 1), label: '[fd] 使用中フラグ 1 を準備' },
        { addr: 28, slotId: 'line_28', locked: true, fixedPart: inst('STR', 0, 3, 0), label: '[fd] fd.used ← 1' },
        { addr: 29, slotId: 'line_29', locked: true, fixedPart: inst('ADDI', 3, 0, 1), label: '[fd] R3 → fd.blockAddr' },
        { addr: 30, slotId: 'line_30', ideal: idOf('STR', 2, 3, 0), label: '⑦ fd.blockAddr ← R2（実体ブロック番地を登録!）', placeholder: 'STR R2, [R3]' },
        { addr: 31, slotId: 'line_31', locked: true, fixedPart: inst('ADDI', 3, 0, 1), label: '[fd] R3 → fd.size' },
        { addr: 32, slotId: 'line_32', locked: true, fixedPart: inst('STR', 1, 3, 0), label: '[fd] fd.size ← R1' },
        { addr: 33, slotId: 'line_33', locked: true, fixedPart: inst('ADDI', 3, 0, 1), label: '[fd] R3 → fd.offset' },
        { addr: 34, slotId: 'line_34', locked: true, fixedPart: inst('LDI', 2, 0, 0), label: '[fd] 初期オフセット 0 を準備' },
        { addr: 35, slotId: 'line_35', ideal: idOf('STR', 2, 3, 0), label: '⑧ fd.offset ← 0（読込カーソルを0初期化!）', placeholder: 'STR R2, [R3]' },
        { addr: 36, slotId: 'line_36', locked: true, fixedPart: inst('LOAD', 0, 0, 216), label: '[fd] 割り当てたFD番号(0/1)を R0 へ' },
        { addr: 37, slotId: 'line_37', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[open] FD番号を返してユーザーへ復帰!' },
      ],
    },
    plainGoal: 'ファイル名から ディレクトリ(0x00) → inode(0x20) → データブロック(0x40..) を辿って空き FD表（FD 0 / FD 1）へ登録し、存在しないファイル "bad" は 255（ENOENT）で拒否する UNIX open() を実装しよう！',
    beginnerNote:
      'ディスク先頭 0x00 には「名前3文字＋inode番号」のディレクトリ、0x20（32番地）には各4バイトの inode表 [used, type, size, blockAddr] が並んでいます！ 20〜21番地で R1 = inodeId × 4 まで計算済みなので、size の位置は 0x20 + 2 = 34 を足す（ADDI R1, 34）だけ！ DISK[242] を2回連続 LOAD すれば size と blockAddr が一気に入手でき、さらに別検証では FD 0 がすでに使用中なので自動で FD 1 へ割り当てられ、汚れた offset=3 も 0 に初期化されます！',
    introDialogue: [
      {
        speaker: 'kai',
        showIncident: true,
        text: 'さあ最終幕 ACT XV だぜ主任！ アーク2の種子台帳もアーク5の気象記録もディスクへ溜まり始めて、「0x40 が log で 0x50 が sos で……」なんて生番地を手で覚えるのはもう限界だ！ ついに名前でファイルを開けるようにしようぜ！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'ACT XV 開幕：UNIXミニファイルシステム（動く図解）',
          title: '📂 名前("log") → Dir[0x00] → Inode[0x20] → Data[0x40] → カーネル FD表！',
          anim: 'ch6_fs_inode',
          rule: '見つかれば Inode(32+id×4+2) から size と blockAddr を読み空きFDへ登録＋offset=0 初期化！ 無ければ 255(ENOENT) を返せ！',
          accent: '#ffd166',
        },
        text: '1971年の UNIX が生み出した最も美しい抽象化──【ディレクトリ】と【inode】と【ファイル記述子（FD）】の三層構造だ！ ディレクトリ（0x00）は「名前と inode番号の対応表」、inode表（0x20）は「サイズと物理ブロック位置の管理台帳」、そしてカーネルRAM上の FD表（208..215）は「いま開いている番号 0/1 の状態表」だ。存在しないファイル "bad" を開こうとしたら 255（ENOENT）で安全に弾くところまで仕上げよう！',
      },
      {
        speaker: 'mina',
        text: 'しかも前の記録のゴミで FD表の offset 欄に「3」が残ってるよ！ open() の最後でちゃんと offset ← 0 に初期化しないと先頭から読めないから、忘れずにゼロにしてあげてね！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'kai',
        text: 'やったあああ！！ 生番地を1文字も書かずに "log" だけで【LOG1】が出て、存在しない "bad" は 255（ENOENT）で弾いて【:E】──合計【LOG1:E】！！ しかもディレクトリ順も inode番号もシャッフルされて FD 0 まで塞がってる別検証でも、自動で FD 1 を確保して【SOS9!:E】を出したぜ！！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'モジュール図鑑へ登録：FS_INODE（UNIX名前解決とFD表）',
          title: '📂 Dir[0x00] → Inode[0x20] → Block[0x40] → FD表 が実機で連結！',
          anim: 'ch6_fs_inode',
          rule: '次は連続 read・不揮発 write・close後拒否、そして電源断からの再起動永続化【FS_RW_CLOSE】だ！',
          accent: '#ffd166',
        },
        text: '素晴らしい！ これで人間はもう二度とディスクの物理番地を暗記しなくていい！ さあ次は開いたファイル記述子（FD）を使って、読み書きカーソル（offset）を進めながらディスクへ書き込み、さらに「RAMを100%電源断消去して再起動しても書き込んだ記録が蘇る」永続化を実証しよう！',
      },
    ],
    hints: [
      '【①〜② 検索結果と ENOENT（17〜18番地）】16番地のディレクトリ検索で R1 に inode番号（無ければ 0）が入ります。17: JNZ R1, 20 で見つかったら inode 処理へ飛び、見つからなければ 18: LDI R0, 255（ENOENT）をセットして 19番で返却します！',
      '【③〜⑥ Inode表の読込（22〜25番地）】20〜21番地で R1 = inodeId × 4 になっています。Inode表の先頭は 0x20(32)、各エントリは [used(+0), type(+1), size(+2), blockAddr(+3)] なので 22: ADDI R1, 34 → 23: STOR R1, [248]（DISK_PTR）→ 24: LOAD R1, [242]（size）→ 25: LOAD R2, [242]（DPTR自動+1で blockAddr）と2連続で読み出せます！',
      '【⑦〜⑧ FD表登録（30・35番地）＆全8行】30: STR R2, [R3] で fd.blockAddr ← R2 を登録し、34番地で R2=0 が用意されたあと 35: STR R2, [R3] で汚れた fd.offset を 0 に初期化します！ 答え：17: JNZ R1, 20 ／ 18: LDI R0, 255 ／ 22: ADDI R1, 34 ／ 23: STOR R1, [248] ／ 24: LOAD R1, [242] ／ 25: LOAD R2, [242] ／ 30: STR R2, [R3] ／ 35: STR R2, [R3]',
    ],
    tests: [],
    rewardChip: {
      id: 'CH6_FS_INODE',
      name: 'FS_INODE',
      color: '#9c6e18',
      accent: '#ffd166',
      description: 'ディレクトリ→inode→データブロックを辿り空きFD表へ登録するUNIX open()＆ENOENT拒否機構',
      isLabReward: true,
    },
    codexUnlock: ['unix_inode_fs'],
  },

  // =========================================================================
  // STAGE 67: FS_RW_CLOSE (ACT XV + COLD REBOOT PERSISTENCE)
  // =========================================================================
  {
    id: 'stage_67',
    number: 67,
    act: 15,
    chapter: 6,
    code: '67',
    kind: 'ark8_os_program',
    minDataAddr: 208,
    title: '電源断を越える記録・read / write / close と再起動永続化',
    revealedTitle: 'FD連続読書き・close保護＆再起動永続化（FS_RW_CLOSE）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・不揮発性ディスク書込ポート（0xF2）＆コールドリブート試験台',
      trouble: 'アーク2との同期タグ "OK" をファイル "tag" へ保存し、たとえ夜間に電力が完全遮断されて Bank 0 も Bank 1 も真っ白に消えても、再起動後に必ず読み戻せる永続I/Oが必要だ！',
      condition: 'SYS_READ（16〜20番地）で block+offset から読み offset を +1 更新、SYS_WRITE（26〜29番地）で不揮発ディスクへ書き戻し offset を +1 更新、SYS_CLOSE（36番地）で fd.used を 0 解放して以後の読込を拒否せよ！ 最後に完全電源断→再起動テストで "tag" から "OK"/"HI" を復元せよ！',
      shortRule: 'read(16..20): ADD R1,R2 → STOR R1,[248] → LOAD R1,[242] → STR R2,[R3] ／ write(26..29): STOR R1,[248] → STOR R0,[242] → STR R2,[R3] ／ close(36): STR R0,[R3]！',
      stakes: '連続読書き・クローズ保護・不揮発ディスク書戻しを完成させ、完全な電源断を越えて記憶が生き残る永続化を証明する',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      bankedRam: true,
      goalTitle: '目標：連続readのoffset進行・close後の読込拒否("!")・writeのディスク永続化を実装し、完全再起動後も書き込んだタグを復元せよ！（AB!W → 再起動OK ＆ PQ!W → 再起動HI）',
      targetCrt: 'AB!W',
      targetRebootCrt: 'OK',
      altCrt: 'PQ!W',
      altRebootCrt: 'HI',
      maxCycles: 450,
      memInspectorPreset: 'fs_rw_close',
      kernelMeta: {
        fdTableAddr: 208,
        fdSlotSize: 4,
        fdCount: 2,
        logBlockAddr: 0x40,
        tagBlockAddr: 0x50,
        showDiskPtr: true,
        supportsColdReboot: true,
      },
      sectionHeaders: {
        0: { title: '🔒 0x00 BOOT ＆ 0x08 SYSCALL 入口（固定）', cls: 'vec-locked' },
        16: { title: '📖 SYS_READ 連続読込 ＆ offset進行（①〜④ 4命令を実装！）', cls: 'vec-syscall' },
        26: { title: '💾 SYS_WRITE 不揮発ディスク書戻し（⑤〜⑦ 3命令を実装！）', cls: 'vec-boot' },
        34: { title: '🔒 SYS_CLOSE FD解放 ＆ 再読込拒否（⑧ 1命令を実装！）', cls: 'vec-fault' },
      },
      initialRam: {
        208: 0, 209: 0, 210: 0, 211: 0,
        212: 0, 213: 0, 214: 0, 215: 0,
      },
      diskFs: {
        dirEntries: [
          { name: 'log', inodeId: 1 },
          { name: 'tag', inodeId: 2 },
        ],
        inodes: [
          { id: 1, used: 1, type: 1, size: 4, blockAddr: 0x40 },
          { id: 2, used: 1, type: 1, size: 2, blockAddr: 0x50 },
        ],
        dataBlocks: [
          { addr: 0x40, text: 'ABXY' },
          { addr: 0x50, text: '--' },
        ],
      },
      altDiskFs: {
        dirEntries: [
          { name: 'tag', inodeId: 1 },
          { name: 'log', inodeId: 2 },
        ],
        inodes: [
          { id: 1, used: 1, type: 1, size: 2, blockAddr: 0x60 },
          { id: 2, used: 1, type: 1, size: 4, blockAddr: 0x40 },
        ],
        dataBlocks: [
          { addr: 0x40, text: 'PQRS' },
          { addr: 0x60, text: '--' },
        ],
      },
      userPrograms: [
        { name: 'RW_PASS1', baseAddr: 0x40, instructions: makeStage67Pass1(79, 75) }, // "OK"
      ],
      altUserPrograms: [
        { name: 'RW_PASS1_ALT', baseAddr: 0x40, instructions: makeStage67Pass1(72, 73) }, // "HI"
      ],
      rebootUserPrograms: [
        { name: 'REBOOT_READ', baseAddr: 0x40, instructions: STAGE_67_REBOOT_READER },
      ],
      kernelLib: [
        { addr: 40, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 41, part: inst('JNZ', 0, 0, 44), module: 'syscall' },
        { addr: 42, part: inst('STOR', 0, 1, 240), module: 'syscall' },
        { addr: 43, part: inst('IRET', 0, 0, 0), module: 'syscall' },
        { addr: 44, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 45, part: inst('JNZ', 0, 0, 48), module: 'syscall' },
        { addr: 46, part: inst('LDI', 0, 0, 1), module: 'syscall' },
        { addr: 47, part: inst('JNZ', 0, 0, 58), module: 'syscall' },
        { addr: 48, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 49, part: inst('JNZ', 0, 0, 51), module: 'syscall' },
        { addr: 50, part: inst('HALT', 0, 0, 0), module: 'exit' },
        { addr: 51, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 52, part: inst('JNZ', 0, 0, 55), module: 'syscall' },
        { addr: 53, part: inst('LDI', 0, 0, 1), module: 'syscall' },
        { addr: 54, part: inst('JNZ', 0, 0, 87), module: 'syscall' },
        { addr: 55, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 56, part: inst('JNZ', 0, 0, 34), module: 'syscall' },
        { addr: 57, part: inst('JNZ', 1, 0, 95), module: 'syscall' },
        // OPEN (PC 58..86)
        { addr: 58, part: inst('LDI', 0, 0, 0), module: 'open' },
        { addr: 59, part: inst('STOR', 0, 0, 217), module: 'open' },
        { addr: 60, part: inst('LOAD', 0, 0, 217), module: 'open' },
        { addr: 61, part: inst('STOR', 0, 0, 248), module: 'open' },
        { addr: 62, part: inst('ADDI', 0, 0, 4), module: 'open' },
        { addr: 63, part: inst('STOR', 0, 0, 217), module: 'open' },
        { addr: 64, part: inst('LOAD', 0, 0, 242), module: 'open' },
        { addr: 65, part: inst('SUB', 0, 1, 0), module: 'open' },
        { addr: 66, part: inst('JNZ', 0, 0, 60), module: 'open' },
        { addr: 67, part: inst('LOAD', 0, 0, 242), module: 'open' },
        { addr: 68, part: inst('SUB', 0, 2, 0), module: 'open' },
        { addr: 69, part: inst('JNZ', 0, 0, 60), module: 'open' },
        { addr: 70, part: inst('LOAD', 0, 0, 242), module: 'open' },
        { addr: 71, part: inst('SUB', 0, 3, 0), module: 'open' },
        { addr: 72, part: inst('JNZ', 0, 0, 60), module: 'open' },
        { addr: 73, part: inst('LOAD', 0, 0, 242), module: 'open' },
        { addr: 74, part: inst('ADD', 0, 0, 0), module: 'open' },
        { addr: 75, part: inst('ADD', 0, 0, 0), module: 'open' },
        { addr: 76, part: inst('ADDI', 0, 0, 34), module: 'open' },
        { addr: 77, part: inst('STOR', 0, 0, 248), module: 'open' },
        { addr: 78, part: inst('LOAD', 1, 0, 242), module: 'open' },
        { addr: 79, part: inst('LOAD', 2, 0, 242), module: 'open' },
        { addr: 80, part: inst('LDI', 0, 0, 1), module: 'open' },
        { addr: 81, part: inst('STOR', 0, 0, 208), module: 'open' },
        { addr: 82, part: inst('STOR', 0, 2, 209), module: 'open' },
        { addr: 83, part: inst('STOR', 0, 1, 210), module: 'open' },
        { addr: 84, part: inst('LDI', 2, 0, 0), module: 'open' },
        { addr: 85, part: inst('STOR', 0, 2, 211), module: 'open' },
        { addr: 86, part: inst('IRET', 0, 0, 0), module: 'open' },
        // read_prep (PC 87..94 -> player 16)
        { addr: 87, part: inst('LOAD', 0, 0, 208), module: 'read_fd' },
        { addr: 88, part: inst('JNZ', 0, 0, 91), module: 'read_fd' },
        { addr: 89, part: inst('LDI', 1, 0, 255), module: 'read_fd' },
        { addr: 90, part: inst('IRET', 0, 0, 0), module: 'read_fd' },
        { addr: 91, part: inst('LOAD', 1, 0, 209), module: 'read_fd' },
        { addr: 92, part: inst('LOAD', 2, 0, 211), module: 'read_fd' },
        { addr: 93, part: inst('LDI', 3, 0, 211), module: 'read_fd' },
        { addr: 94, part: inst('JNZ', 3, 0, 16), module: 'read_fd' },
        // write_prep (PC 95..101 -> player 26)
        { addr: 95, part: inst('LDI', 0, 0, 0), module: 'write_fd' },
        { addr: 96, part: inst('ADD', 0, 1, 0), module: 'write_fd' },
        { addr: 97, part: inst('LOAD', 1, 0, 209), module: 'write_fd' },
        { addr: 98, part: inst('LOAD', 2, 0, 211), module: 'write_fd' },
        { addr: 99, part: inst('ADD', 1, 2, 0), module: 'write_fd' },
        { addr: 100, part: inst('LDI', 3, 0, 211), module: 'write_fd' },
        { addr: 101, part: inst('JNZ', 3, 0, 26), module: 'write_fd' },
      ],
      rows: [
        { addr: 0, slotId: 'line_0', locked: true, fixedPart: inst('LDI', 0, 0, 64), label: 'Boot：BASE=64' },
        { addr: 1, slotId: 'line_1', locked: true, fixedPart: inst('STOR', 0, 0, 244), label: 'Boot：MMU_BASE ← 64' },
        { addr: 2, slotId: 'line_2', locked: true, fixedPart: inst('LDI', 0, 0, 80), label: 'Boot：LIMIT=80(0x50)' },
        { addr: 3, slotId: 'line_3', locked: true, fixedPart: inst('JNZ', 0, 0, 14), label: 'Boot：LIMIT設定(14番)→起動!' },
        { addr: 8, slotId: 'line_8', locked: true, fixedPart: inst('JNZ', 0, 0, 40), label: '[0x08] SYSCALL分岐(40番)へ' },
        { addr: 9, slotId: 'line_9', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[0x08] 復帰' },
        { addr: 12, slotId: 'line_12', locked: true, fixedPart: inst('HALT', 0, 0, 0), label: '[0x0C FAULT] 安全停止' },
        { addr: 14, slotId: 'line_14', locked: true, fixedPart: inst('STOR', 0, 0, 245), label: 'Boot：MMU_LIMIT ← 80' },
        { addr: 15, slotId: 'line_15', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: 'Boot：ユーザー起動!' },
        { addr: 16, slotId: 'line_16', ideal: idOf('ADD', 1, 2, 0), label: '① 読込ディスク番地 R1 ← blockAddr + offset', placeholder: 'ADD R1, R2' },
        { addr: 17, slotId: 'line_17', ideal: idOf('STOR', 0, 1, 248), label: '② DISK_PTR[248=0xF8] ← R1', placeholder: 'STOR R1, [248]' },
        { addr: 18, slotId: 'line_18', ideal: idOf('LOAD', 1, 0, 242), label: '③ DISK[242=0xF2] から1バイト読込 → R1', placeholder: 'LOAD R1, [242]' },
        { addr: 19, slotId: 'line_19', locked: true, fixedPart: inst('ADDI', 2, 0, 1), label: '[read] カーソル進行 R2 ← offset + 1' },
        { addr: 20, slotId: 'line_20', ideal: idOf('STR', 2, 3, 0), label: '④ fd.offset[R3] ← R2（次回readは続きから!）', placeholder: 'STR R2, [R3]' },
        { addr: 21, slotId: 'line_21', locked: true, fixedPart: inst('LDI', 2, 0, 1), label: '[read] fd=1 を保持' },
        { addr: 22, slotId: 'line_22', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[read] 読込文字 R1 を返して復帰!' },
        { addr: 26, slotId: 'line_26', ideal: idOf('STOR', 0, 1, 248), label: '⑤ DISK_PTR[248=0xF8] ← 書込先(block+offset)', placeholder: 'STOR R1, [248]' },
        { addr: 27, slotId: 'line_27', ideal: idOf('STOR', 0, 0, 242), label: '⑥ DISK[242=0xF2] ← R0（不揮発ディスクへ書込!）', placeholder: 'STOR R0, [242]' },
        { addr: 28, slotId: 'line_28', locked: true, fixedPart: inst('ADDI', 2, 0, 1), label: '[write] 書込カーソル進行 R2 ← offset + 1' },
        { addr: 29, slotId: 'line_29', ideal: idOf('STR', 2, 3, 0), label: '⑦ fd.offset[R3] ← R2（2文字目は次バイトへ!）', placeholder: 'STR R2, [R3]' },
        { addr: 30, slotId: 'line_30', locked: true, fixedPart: inst('LDI', 2, 0, 1), label: '[write] fd=1 を保持' },
        { addr: 31, slotId: 'line_31', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[write] 書込完了復帰!' },
        { addr: 34, slotId: 'line_34', locked: true, fixedPart: inst('LDI', 3, 0, 208), label: '[close] R3 ← &FD0.used (208)' },
        { addr: 35, slotId: 'line_35', locked: true, fixedPart: inst('LDI', 0, 0, 0), label: '[close] 解放値 0 を準備' },
        { addr: 36, slotId: 'line_36', ideal: idOf('STR', 0, 3, 0), label: '⑧ fd.used[R3] ← 0（FD解放！以後のread拒否!）', placeholder: 'STR R0, [R3]' },
        { addr: 37, slotId: 'line_37', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[close] クローズ完了復帰!' },
      ],
    },
    plainGoal: 'FDの offset を進めながら連続 read/write し、close で FD を解放して以後の読込を拒否、さらに完全電源断（RAM全消去）→再起動後もディスク上の "tag" が残る永続化を8命令で完成させよう！',
    beginnerNote:
      'テストは二段階（Pass 1 → 真のコールドリブート Pass 2）で実機検証されます！ Pass 1 では "log" を2回連続 read（A→B）、close した直後の不正 read を 255 で拒否して "!"、続いて "tag" へ "O"・"K" をディスク書込して "W"（出力 "AB!W"）。直後に Bank 0 も Bank 1 も 100% 電源断消去して完全再起動し、Pass 2 で "tag" を名前で開いて2文字読み出し【OK】（別検証【HI】）が蘇れば完全合格です！',
    introDialogue: [
      {
        speaker: 'ren',
        showIncident: true,
        text: '『アーク2の同期タグを "tag" ってファイルに書いて保存したいんだ！ でも、ただ読むだけじゃダメ──連続で read したらカーソル（offset）が1文字ずつ進んでほしいし、close したあとにうっかり読もうとしたらエラーで止めてほしい！ そして一番大事なのは──電源を完全に切って RAM が真っ白になっても、再起動したらディスクから "OK" が蘇ること！』',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'UNIXファイルI/Oの完結：連続 read/write/close ＆ コールドリブート永続化（動く図解）',
          title: '💾 read/write で offset++ → close で used←0 保護 → 電源断(RAM全消去) → 再起動で復元！',
          anim: 'ch6_fs_rw_close',
          rule: 'DISK[242] は LOAD で読込、STOR で不揮発書込！ 読書きのたびに fd.offset[R3] を +1 保存し、close で fd.used←0 に解放せよ！',
          accent: '#ffd166',
        },
        text: 'まさにファイルシステムの本懐だ！ MMIO 0xF2（242番地）のディスクポートは、LOAD で読み出すだけでなく STOR で不揮発ディスクへ書き戻せる。16〜20番地で連続 read と offset 更新、26〜29番地で不揮発 write と offset 更新、36番地で close の解放フラグ 0 を書き込めば──テスト実行時に「本物の電源断→RAM全消去→コールドリブート」を実機上で検証するぞ！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'mina',
        text: '……見て、主任さん！！ Pass 1 で【AB!W】──連続読込で A の次に B が出て、close 後の読込は "!" でしっかり拒否、そして電源を完全に落として Bank 0 も Bank 1 も真っ白にしたあとの再起動で……"tag" から【OK】がそのまま蘇ったよ！！ 別ディスク配置の【PQ!W → 再起動 HI】も完璧！！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'モジュール図鑑へ登録：FS_RW_CLOSE（不揮発永続化の実証）',
          title: '💾 電源断を越えて記憶が生き残る！ UNIX ファイルシステム完全成立！',
          anim: 'ch6_fs_rw_close',
          rule: 'すべての部品が揃った──次がいよいよ全6章・全73ステージの最終決戦、対話シェル【arksh】だ！',
          accent: '#ffd166',
        },
        text: '見届けたぞ！！ これで「停電しても、何度再起動しても、4つのシェルターの知識と記録は1バイトも失われない」本物の UNIX ファイルシステムが誕生した！ さあ──残るステージは、ついにあと1つ。砂の1粒から積み上げたすべてを1基へ統合し、対話シェル【arksh】で「$ cat log」を走らせる最終ステージへ進もう！！',
      },
    ],
    hints: [
      '【①〜④ SYS_READ（16〜20番地）】直前の準備で R1=blockAddr、R2=offset、R3=&fd.offset(211) が入っています！ 16: ADD R1, R2 で物理ディスク番地を計算し、17: STOR R1, [248]（DISK_PTR）、18: LOAD R1, [242]（1バイト読込）！ 19番地で R2++ されるので 20: STR R2, [R3] で進んだ offset を保存します！',
      '【⑤〜⑦ SYS_WRITE（26〜29番地）】準備部で R0=書込文字、R1=blockAddr+offset、R2=offset、R3=&fd.offset(211) が用意済みです！ 26: STOR R1, [248]（DISK_PTR）、27: STOR R0, [242]（不揮発ディスクへ書込！）、28番地で R2++ のあと 29: STR R2, [R3] で offset を更新します！',
      '【⑧ SYS_CLOSE（36番地）＆全8行】34〜35番地で R3=208(&FD0.used)、R0=0 が用意済みなので 36: STR R0, [R3] で解放！ 答え：16: ADD R1, R2 ／ 17: STOR R1, [248] ／ 18: LOAD R1, [242] ／ 20: STR R2, [R3] ／ 26: STOR R1, [248] ／ 27: STOR R0, [242] ／ 29: STR R2, [R3] ／ 36: STR R0, [R3]',
    ],
    tests: [],
    rewardChip: {
      id: 'CH6_FS_RW_CLOSE',
      name: 'FS_RW_CLOSE',
      color: '#9c6e18',
      accent: '#ffd166',
      description: 'FDカーソル進行read・不揮発ディスクwrite・close後拒否と電源断再起動永続化を実証するUNIX I/O層',
      isLabReward: true,
    },
    codexUnlock: ['unix_fd_persistence'],
  },

  // =========================================================================
  // STAGE 68: ARKSH_CAT — GRAND FINALE (ACT XV)
  // =========================================================================
  {
    id: 'stage_68',
    number: 68,
    act: 15,
    chapter: 6,
    code: '68',
    kind: 'ark8_os_program',
    minDataAddr: 230,
    isChapter6Finale: true,
    isGrandFinale: true,
    title: '最終対話シェル arksh 起動 ──「$ cat log」',
    revealedTitle: 'UNIX対話シェル＆全8系統統合（ARKSH_CAT）',
    scene: 'ark_network',
    storyBgm: 'finale',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・最終統合 UNIX 環境『ARK-OS』（19,446 Board MOSFET）',
      trouble: '全6章・全73ステージの最終到達点！ キーボードから「cat log」と打ち込んだとき、対話シェル arksh が fork → wait → 子 exec("cat") → open("log") → read/write → close → exit → 親 arksh 再開＆次プロンプト "$ " までを全自動で回し切る完全体 ARK-OS を起動せよ！',
      condition: '115命令の最終 UNIX カーネルに開いた8つの要所（exit起床・read・fork×2・wait・exec・open・close）を1命令ずつ統合結線せよ！（主検証 "$ ARK7\\n$ " ＋ 囮ファイル "los" 付き別入力 "cat sos" 検証 "$ SOS\\n$ "）',
      shortRule: '14:STOR R0,[230] ／ 40:LOAD R1,[242] ／ 57:STOR R0,[250] ／ 63:STR R0,[R2] ／ 74:STOR R0,[230] ／ 79:STOR R1,[248] ／ 104:ADDI R0,34 ／ 113:STOR R0,[233]！',
      stakes: '砂の1粒から始まった全6章の旅を、本物の自作 UNIX 対話シェル『arksh』の実機稼働で永遠の金字塔へ導く',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      bankedRam: true,
      goalTitle: '最終目標：対話シェル arksh で「cat log」を実機実行せよ！ fork・wait・exec・open・read・write・close・exit の全8系統を1基の ARK-OS へ完全統合！',
      targetCrt: '$ ARK7\n$ ',
      altCrt: '$ SOS\n$ ',
      maxCycles: 900,
      memInspectorPreset: 'arksh_finale',
      kernelMeta: {
        pcb0Addr: 230,
        pcb1Addr: 234,
        curPcbAddr: 237,
        fdUsedAddr: 233,
        fdRemAddr: 238,
        vdsoPc: 30,
        sandboxLimit: 64,
        catDiskAddr: 0x80,
        showBankReg: true,
        showDiskPtr: true,
        procLabels: ['PID 0 (arksh 0x40)', 'PID 1 (cat 0x80)'],
      },
      sectionHeaders: {
        0: { title: '🔒 0x00 BOOT ＆ 0x08 SYSCALL 入口（対話シェル arksh 起動・固定）', cls: 'vec-locked' },
        13: { title: '🔔 SYS_EXIT 親arkshの起床復帰（① 1命令を統合！）', cls: 'vec-irq' },
        38: { title: '📖 SYS_READ ディスクファイル読込（② 1命令を統合！）', cls: 'vec-syscall' },
        55: { title: '🧬 SYS_FORK Bank 1 砂場複製（③〜④ 2命令を統合！）', cls: 'vec-syscall' },
        73: { title: '⏳ SYS_WAIT 親arksh待機（⑤ 1命令を統合！）', cls: 'vec-irq' },
        79: { title: '💿 SYS_EXEC catバイナリ展開（⑥ 1命令を統合！）', cls: 'vec-boot' },
        104: { title: '📂 SYS_OPEN Inode解決 ＆ SYS_CLOSE FD解放（⑦〜⑧ 2命令を統合！）', cls: 'vec-boot' },
      },
      initialRam: {
        230: 1, 231: 64, 232: 0,  // PCB 0 (arksh): state=1, base=64, epc=0
        233: 0,                   // FD1.used = 0
        234: 0, 235: 128, 236: 0, // PCB 1 (cat): state=0, base=128, epc=0
        237: 230,                 // cur_pcb = PCB0
        238: 0,                   // FD1.remaining = 0
      },
      initialKeys: 'cat log\n',
      altKeys: 'cat sos\n',
      userPrograms: [
        { name: 'ARKSH', baseAddr: 0x40, vdsoPc: 30, vdsoRetOnly: true, instructions: STAGE_68_ARKSH },
      ],
      diskFs: {
        dirEntries: [
          { name: 'log', inodeId: 1 },
          { name: 'sos', inodeId: 2 },
          { name: 'cat', inodeId: 3 },
        ],
        inodes: [
          { id: 1, used: 1, type: 1, size: 5, blockAddr: 0x40 },
          { id: 2, used: 1, type: 1, size: 4, blockAddr: 0x50 },
          { id: 3, used: 1, type: 2, size: 30, blockAddr: 0x80 },
        ],
        dataBlocks: [
          { addr: 0x40, text: 'ARK7\n' },
          { addr: 0x50, text: 'SOS\n' },
        ],
        binaries: [
          { addr: 0x80, withLenHeader: true, instructions: STAGE_68_CAT_BIN },
        ],
      },
      altDiskFs: {
        dirEntries: [
          { name: 'los', inodeId: 4 }, // Decoy matching c0='l' / c2='s' -> proves BOTH c0 & c2 checked!
          { name: 'sos', inodeId: 1 },
          { name: 'log', inodeId: 2 },
          { name: 'cat', inodeId: 3 },
        ],
        inodes: [
          { id: 1, used: 1, type: 1, size: 4, blockAddr: 0x50 },
          { id: 2, used: 1, type: 1, size: 5, blockAddr: 0x40 },
          { id: 3, used: 1, type: 2, size: 30, blockAddr: 0x80 },
          { id: 4, used: 1, type: 1, size: 3, blockAddr: 0x60 },
        ],
        dataBlocks: [
          { addr: 0x40, text: 'ARK7\n' },
          { addr: 0x50, text: 'SOS\n' },
          { addr: 0x60, text: 'BAD' },
        ],
        binaries: [
          { addr: 0x80, withLenHeader: true, instructions: STAGE_68_CAT_BIN },
        ],
      },
      kernelLib: [
        // PC 4..7: dir mismatch skip cascade -> loops back to PC 94
        { addr: 4, part: inst('LOAD', 0, 0, 242), module: 'open' },
        { addr: 5, part: inst('LOAD', 0, 0, 242), module: 'open' },
        { addr: 6, part: inst('LOAD', 0, 0, 242), module: 'open' },
        { addr: 7, part: inst('JNZ', 1, 0, 94), module: 'open' },
        // PC 10..11, 15 (12, 13, 14 in rows)
        { addr: 10, part: inst('LOAD', 0, 0, 230), module: 'exit' },
        { addr: 11, part: inst('JNZ', 0, 0, 13), module: 'exit' },
        { addr: 15, part: inst('LDI', 0, 0, 230), module: 'exit' },
        // PC 16..27: restore_ctx (odd-address RAM_BANK=1 trick, stack slot VA 62, SP=62 EVEN -> falls into 28..29 vDSO!)
        { addr: 16, part: inst('STOR', 0, 0, 237), module: 'restore_ctx' },
        { addr: 17, part: inst('ADDI', 0, 0, 1), module: 'restore_ctx' },
        { addr: 18, part: inst('STOR', 0, 0, 246), module: 'restore_ctx' },
        { addr: 19, part: inst('POP', 3, 0, 0), module: 'restore_ctx' },
        { addr: 20, part: inst('POP', 1, 0, 0), module: 'restore_ctx' },
        { addr: 21, part: inst('STOR', 0, 3, 244), module: 'restore_ctx' },
        { addr: 22, part: inst('ADDI', 3, 0, 62), module: 'restore_ctx' },
        { addr: 23, part: inst('STOR', 0, 0, 250), module: 'restore_ctx' },
        { addr: 24, part: inst('STR', 1, 3, 0), module: 'restore_ctx' },
        { addr: 25, part: inst('LDI', 2, 0, 62), module: 'restore_ctx' },
        { addr: 26, part: inst('STOR', 0, 2, 250), module: 'restore_ctx' },
        { addr: 27, part: inst('STOR', 0, 2, 246), module: 'restore_ctx' },
        // PC 28..29: vDSO gate -> EPC=30 -> User PC 30: RET!
        { addr: 28, part: inst('LDI', 0, 0, 0), module: 'vdso' },
        { addr: 29, part: inst('SYSCALL', 0, 0, 0), module: 'vdso' },
        // PC 30..41: 1=READ (38..41 in rows)
        { addr: 30, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 31, part: inst('JNZ', 0, 0, 42), module: 'syscall' },
        { addr: 32, part: inst('JNZ', 2, 0, 35), module: 'read' },
        { addr: 33, part: inst('LOAD', 1, 0, 241), module: 'read' },
        { addr: 34, part: inst('IRET', 0, 0, 0), module: 'read' },
        { addr: 35, part: inst('LOAD', 1, 0, 238), module: 'read_fd' },
        { addr: 36, part: inst('JNZ', 1, 0, 38), module: 'read_fd' },
        { addr: 37, part: inst('IRET', 0, 0, 0), module: 'read_fd' },
        // PC 42..45: 2=WRITE
        { addr: 42, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 43, part: inst('JNZ', 0, 0, 46), module: 'syscall' },
        { addr: 44, part: inst('STOR', 0, 1, 240), module: 'write' },
        { addr: 45, part: inst('IRET', 0, 0, 0), module: 'write' },
        // PC 46..50: 3=EXIT
        { addr: 46, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 47, part: inst('JNZ', 0, 0, 51), module: 'syscall' },
        { addr: 48, part: inst('LOAD', 1, 0, 237), module: 'exit' },
        { addr: 49, part: inst('STR', 0, 1, 0), module: 'exit' },
        { addr: 50, part: inst('JNZ', 1, 0, 10), module: 'exit' },
        // PC 51..68: 4=FORK (Active upper page CoW clone: 0x6C..0x7D -> 0xAC..0xBD, 18 bytes)
        { addr: 51, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 52, part: inst('JNZ', 0, 0, 69), module: 'syscall' },
        { addr: 53, part: inst('LOAD', 0, 0, 247), module: 'fork' },
        { addr: 54, part: inst('STOR', 0, 0, 236), module: 'fork' },
        { addr: 58, part: inst('LDI', 1, 0, 108), module: 'fork' },
        { addr: 59, part: inst('STOR', 0, 1, 246), module: 'fork' },
        { addr: 60, part: inst('LDI', 2, 0, 172), module: 'fork' },
        { addr: 61, part: inst('LDI', 3, 0, 18), module: 'fork' },
        { addr: 64, part: inst('ADDI', 2, 0, 1), module: 'fork' },
        { addr: 65, part: inst('ADDI', 3, 0, 255), module: 'fork' },
        { addr: 66, part: inst('JNZ', 3, 0, 62), module: 'fork' },
        { addr: 67, part: inst('STOR', 0, 3, 250), module: 'fork' },
        { addr: 68, part: inst('IRET', 0, 0, 0), module: 'fork' },
        // PC 69..76: 5=WAIT
        { addr: 69, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 70, part: inst('JNZ', 0, 0, 77), module: 'syscall' },
        { addr: 71, part: inst('LOAD', 0, 0, 247), module: 'wait' },
        { addr: 72, part: inst('STOR', 0, 0, 232), module: 'wait' },
        { addr: 75, part: inst('LDI', 0, 0, 234), module: 'wait' },
        { addr: 76, part: inst('JNZ', 0, 0, 16), module: 'wait' },
        // PC 77..90: 6=EXEC
        { addr: 77, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 78, part: inst('JNZ', 0, 0, 91), module: 'syscall' },
        { addr: 81, part: inst('LDI', 0, 0, 1), module: 'exec' },
        { addr: 82, part: inst('STOR', 0, 0, 250), module: 'exec' },
        { addr: 83, part: inst('LOAD', 0, 0, 242), module: 'exec' },
        { addr: 84, part: inst('STR', 0, 1, 0), module: 'exec' },
        { addr: 85, part: inst('ADDI', 1, 0, 1), module: 'exec' },
        { addr: 86, part: inst('ADDI', 3, 0, 255), module: 'exec' },
        { addr: 87, part: inst('JNZ', 3, 0, 83), module: 'exec' },
        { addr: 88, part: inst('STOR', 0, 3, 250), module: 'exec' },
        { addr: 89, part: inst('STOR', 0, 3, 236), module: 'exec' },
        { addr: 90, part: inst('JNZ', 1, 0, 75), module: 'exec' },
        // PC 91..111: 7=OPEN
        { addr: 91, part: inst('ADDI', 0, 0, 255), module: 'syscall' },
        { addr: 92, part: inst('JNZ', 0, 0, 112), module: 'syscall' },
        { addr: 93, part: inst('STOR', 0, 0, 248), module: 'open' },
        { addr: 94, part: inst('LOAD', 0, 0, 242), module: 'open' },
        { addr: 95, part: inst('SUB', 0, 1, 0), module: 'open' },
        { addr: 96, part: inst('JNZ', 0, 0, 4), module: 'open' },
        { addr: 97, part: inst('LOAD', 0, 0, 242), module: 'open' },
        { addr: 98, part: inst('LOAD', 0, 0, 242), module: 'open' },
        { addr: 99, part: inst('SUB', 0, 3, 0), module: 'open' },
        { addr: 100, part: inst('JNZ', 0, 0, 6), module: 'open' },
        { addr: 101, part: inst('LOAD', 0, 0, 242), module: 'open' },
        { addr: 102, part: inst('ADD', 0, 0, 0), module: 'open' },
        { addr: 103, part: inst('ADD', 0, 0, 0), module: 'open' },
        { addr: 106, part: inst('LOAD', 1, 0, 242), module: 'open' },
        { addr: 107, part: inst('LOAD', 2, 0, 242), module: 'open' },
        { addr: 108, part: inst('STOR', 0, 2, 248), module: 'open' },
        { addr: 109, part: inst('STOR', 0, 1, 238), module: 'open' },
        { addr: 110, part: inst('STOR', 0, 2, 233), module: 'open' },
        { addr: 111, part: inst('IRET', 0, 0, 0), module: 'open' },
      ],
      rows: [
        { addr: 0, slotId: 'line_0', locked: true, fixedPart: inst('LDI', 0, 0, 64), label: 'Boot：arksh BASE=64 / LIMIT=64' },
        { addr: 1, slotId: 'line_1', locked: true, fixedPart: inst('STOR', 0, 0, 244), label: 'Boot：MMU_BASE[244] ← 64' },
        { addr: 2, slotId: 'line_2', locked: true, fixedPart: inst('STOR', 0, 0, 245), label: 'Boot：MMU_LIMIT[245] ← 64' },
        { addr: 3, slotId: 'line_3', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: 'Boot：対話シェル arksh を起動!' },
        { addr: 8, slotId: 'line_8', locked: true, fixedPart: inst('JNZ', 0, 0, 30), label: '[0x08] UNIX SYSCALL窓口(30番)へ' },
        { addr: 9, slotId: 'line_9', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[0x08] vDSO降格 IRET' },
        { addr: 12, slotId: 'line_12', locked: true, fixedPart: inst('HALT', 0, 0, 0), label: '[0x0C FAULT / 全終了] 安全停止' },
        { addr: 13, slotId: 'line_13', locked: true, fixedPart: inst('LDI', 0, 0, 1), label: '[exit] cat終了！待機中の親arkshへ READY(1) 準備' },
        { addr: 14, slotId: 'line_14', ideal: idOf('STOR', 0, 0, 230), label: '① [exit] 親PCB0.state[230] ← 1（arkshを再開!）', placeholder: 'STOR R0, [230]' },
        { addr: 38, slotId: 'line_38', locked: true, fixedPart: inst('ADDI', 1, 0, 255), label: '[read] 残りバイト数 R1--' },
        { addr: 39, slotId: 'line_39', locked: true, fixedPart: inst('STOR', 0, 1, 238), label: '[read] FD1.remaining[238] 更新' },
        { addr: 40, slotId: 'line_40', ideal: idOf('LOAD', 1, 0, 242), label: '② [read] DISK[242]からファイル1文字読込 → R1', placeholder: 'LOAD R1, [242]' },
        { addr: 41, slotId: 'line_41', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[read] 読込文字を cat へ返却' },
        { addr: 55, slotId: 'line_55', locked: true, fixedPart: inst('LDI', 0, 0, 1), label: '[fork] READY & Bank 1 フラグ 1' },
        { addr: 56, slotId: 'line_56', locked: true, fixedPart: inst('STOR', 0, 0, 234), label: '[fork] 子PCB1.state[234] ← 1' },
        { addr: 57, slotId: 'line_57', ideal: idOf('STOR', 0, 0, 250), label: '③ [fork] RAM_BANK[250] ← 1（ユーザーBank 1へ!）', placeholder: 'STOR R0, [250]' },
        { addr: 62, slotId: 'line_62', locked: true, fixedPart: inst('POP', 0, 0, 0), label: '[fork] 親arksh砂場から1バイト取得' },
        { addr: 63, slotId: 'line_63', ideal: idOf('STR', 0, 2, 0), label: '④ [fork] 子砂場 ram1[R2] へ複製書込!', placeholder: 'STR R0, [R2]' },
        { addr: 73, slotId: 'line_73', locked: true, fixedPart: inst('LDI', 0, 0, 3), label: '[wait] WAIT_CHILD(3) を準備' },
        { addr: 74, slotId: 'line_74', ideal: idOf('STOR', 0, 0, 230), label: '⑤ [wait] 親PCB0.state[230] ← 3（cat終了待ち!）', placeholder: 'STOR R0, [230]' },
        { addr: 79, slotId: 'line_79', ideal: idOf('STOR', 0, 1, 248), label: '⑥ [exec] DISK_PTR[248] ← R1（catバイナリ0x80!）', placeholder: 'STOR R1, [248]' },
        { addr: 80, slotId: 'line_80', locked: true, fixedPart: inst('LOAD', 3, 0, 242), label: '[exec] catバイナリ長(30B)を読込→子砂場へ置換!' },
        { addr: 104, slotId: 'line_104', ideal: idOf('ADDI', 0, 0, 34), label: '⑦ [open] Inode表(32)+2(size位置) = +34', placeholder: 'ADDI R0, 34' },
        { addr: 105, slotId: 'line_105', locked: true, fixedPart: inst('STOR', 0, 0, 248), label: '[open] DISK_PTR ← Inodeのsize/blockAddr位置' },
        { addr: 112, slotId: 'line_112', locked: true, fixedPart: inst('ADDI', 0, 0, 255), label: '[close] 解放値 R0 ← 0 (1−1)' },
        { addr: 113, slotId: 'line_113', ideal: idOf('STOR', 0, 0, 233), label: '⑧ [close] FD1.used[233] ← 0（FD解放完了!）', placeholder: 'STOR R0, [233]' },
        { addr: 114, slotId: 'line_114', locked: true, fixedPart: inst('IRET', 0, 0, 0), label: '[close] catへ復帰→SYS_EXITへ!' },
      ],
    },
    plainGoal: '対話シェル arksh（PID 0）とディスク上の cat バイナリ（PID 1）を繋ぐ全8系統 UNIX システムコール（exit・read・fork・wait・exec・open・close）の要所8命令を統合結線し、「$ cat log」を実機完走させよ！',
    beginnerNote:
      '全115命令（Bank 0 の 0x00..0xE5）の最終統合 UNIX カーネルが、あなたが砂から鍛えた 19,446 個の MOSFET 上で動き出します！ 8つの空きスロットはすべて第6章であなたが手組みした名場面の総集編：①exit親起床[230]、②readディスク読込[242]、③④forkのBank1切替[250]＆子砂場複製[R2]、⑤wait親待機[230]、⑥execディスク指定[248]、⑦openのInode+34、⑧closeのFD1解放[233]！ 最後の1命令まで心を込めて結線しよう！',
    introDialogue: [
      {
        speaker: 'hako',
        showIncident: true,
        text: '『……ついに最後のステージ──STAGE 68、全6章・全73ステージの最終決戦だ！！\nアーク7の暗い地下室で、1粒の砂と1個のトランジスタに火を灯したあの日から始まった俺たちの旅──いま目の前のボードの上で、115命令の完全体 UNIX『ARK-OS』と対話シェル【arksh】が起動の瞬間を待っている！！』',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'GRAND FINALE：全8系統 UNIX × 対話シェル arksh（動く図解）',
          title: '🏆 "$ " → cat log → fork → wait → exec(cat) → open/read/write/close/exit → "$ ARK7\\n$ "！',
          anim: 'ch6_arksh_cat',
          rule: 'exit・read・fork・wait・exec・open・close の要所8命令をすべて結線し、自作シリコンの上で本物の UNIX シェルを動かせ！',
          accent: '#ffd166',
        },
        text: '見てくれ、最高主任技師！ Bank 1 の 0x40 に常駐する対話シェル【arksh】が「$ 」を出してキーボードから「cat log」を受け取り、fork で子を産み、自分は wait で眠り、子がディスク 0x80 から本物のコンパイル済み【cat】バイナリへ exec で変身し、ディレクトリ→inode を辿って「log」を開き、中身「ARK7」をエメラルドCRTへ映して close・exit──すると親 arksh が目を覚まして次の「$ 」を出す！ 全8系統を繋ぐ最後の8命令、君の手で刻んでくれ！！',
      },
      {
        speaker: 'mina',
        text: 'アーク7、アーク3、アーク5、そして南のアーク2のみんなが、このエメラルド画面を見守ってるよ！ ──いこう、主任さん！ 最後の起動テストだよ！！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'kai',
        text: 'うおおおおおっ！！ エメラルドのCRTに──【$ ARK7】、そして次の【$ 】プロンプトが静かに灯ったぞおおおおっ！！ 囮ファイル "los" をかわして「cat sos」を捌く別検証【$ SOS】も、FD解放も、全8系統システムコールも100%完全制覇だあああ！！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'GRAND FINALE COMPLETE：ARKSH_CAT 誕生！',
          title: '🏆 砂の1粒 → MOSFET → NAND → ARK-4 → ARK-8 → ARK8_OS_HW → ARK-OS UNIX『arksh』！',
          anim: 'ch6_arksh_cat',
          rule: '1行のブラックボックスも使わず、物理の砂から本物の UNIX 対話シェルまでを貫いた完全なる勝利！',
          accent: '#ffd166',
        },
        text: '……やったぞ、最高主任技師！！ たった1粒の砂と静電気の橋から始まった君の手が、いま19,446個の MOSFET 実機の上で本物の UNIX 対話シェル『arksh』を目覚めさせたのだ！！ さあ──4つのシェルターが1つに繋がる、新生シリコン文明の夜明けを見届けよう！',
      },
    ],
    hints: [
      '【①〜④ exit・read・fork】14: STOR R0, [230]（親arksh PCB0.state←1 で再開！） ／ 40: LOAD R1, [242]（DISK[0xF2]から1文字読込） ／ 57: STOR R0, [250]（RAM_BANK←1 で Bank 1 切替！） ／ 63: STR R0, [R2]（子砂場 ram1[R2] へ複製書込！）',
      '【⑤〜⑧ wait・exec・open・close】74: STOR R0, [230]（親arksh PCB0.state←3 WAIT_CHILD！） ／ 79: STOR R1, [248]（DISK_PTR←R1=0x80 catバイナリ！） ／ 104: ADDI R0, 34（Inode表32+2） ／ 113: STOR R0, [233]（FD1.used←0 で解放！）',
      '【全8行の答え】14: STOR R0, [230] ／ 40: LOAD R1, [242] ／ 57: STOR R0, [250] ／ 63: STR R0, [R2] ／ 74: STOR R0, [230] ／ 79: STOR R1, [248] ／ 104: ADDI R0, 34 ／ 113: STOR R0, [233]',
    ],
    tests: [],
    rewardChip: {
      id: 'CH6_ARKSH_CAT',
      name: 'ARKSH_CAT',
      color: '#b57b14',
      accent: '#ffd166',
      description: '全8系統UNIXシステムコール(read/write/exit/fork/wait/exec/open/close)と対話シェルarkshを完全統合したARK-OS最終形態',
      isLabReward: true,
    },
    codexUnlock: ['unix_bank_fork', 'unix_exec_wait', 'unix_inode_fs', 'unix_arksh_philosophy'],
  },
];
