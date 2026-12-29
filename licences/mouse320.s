# MOUSE320.COM, our own. Starts GRAFX2.EXE and, while it runs in the 320 x 200 mode, converts the across position between
# GrafX2's 0 to 319 and the mouse driver's 0 to 639, which this DOS version of GrafX2 forgets to do. It also answers
# GrafX2's requests to wait. GrafX2 itself is unmodified.
# Build: clang -target i386-none-elf -m16 -c mouse320.s ; the .text section is the program.
.code16
.text
start:
  movw $TOP, %sp
  movb $0x4A, %ah               # keep only the memory this needs
  movw $PARAS, %bx
  int $0x21
  movw $0x3533, %ax             # remember the mouse driver
  int $0x21
  movw %bx, OLD
  movw %es, OLD+2
  movw $HOOK, %dx               # and stand in front of it
  movw $0x2533, %ax
  int $0x21
  movw $0x3515, %ax             # the same for the wait service
  int $0x21
  movw %bx, OLD15
  movw %es, OLD15+2
  movw $WAIT, %dx
  movw $0x2515, %ax
  int $0x21
  movw %cs, %ax
  movw %ax, %es
  movw %ax, BLOCK+4
  movw %ax, BLOCK+8
  movw %ax, BLOCK+12
  movw $NAME, %dx               # run the program
  movw $BLOCK, %bx
  movw $0x4B00, %ax
  int $0x21
  cli
  movw %cs, %ax
  movw %ax, %ss
  movw $TOP, %sp
  sti
  movw %ax, %ds
  movw %ds:OLD15, %dx           # put both services back
  movw %ds:OLD15+2, %ds
  movw $0x2515, %ax
  int $0x21
  movw %cs, %ax
  movw %ax, %ds
  movw %ds:OLD, %dx
  movw %ds:OLD+2, %ds
  movw $0x2533, %ax
  int $0x21
  movw $0x4C00, %ax
  int $0x21
hook:
  pushw %ax
  pushw %ds
  movw $0x40, %ax
  movw %ax, %ds
  cmpb $0x13, %ds:0x49          # only in the 320 x 200 mode
  popw %ds
  popw %ax
  jne 3f
  cmpw $3, %ax                  # asking for the position: halve it
  je 1f
  cmpw $4, %ax                  # setting the position: double it
  jne 3f
  shlw $1, %cx
  pushfw
  lcallw *%cs:OLD
  shrw $1, %cx
  iretw
1: pushfw
  lcallw *%cs:OLD
  shrw $1, %cx
  iretw
3: ljmpw *%cs:OLD
# INT 15h function 86h, wait CX:DX microseconds. The machine's own version stalls under GrafX2 until something else happens,
# so the pointer always trailed one move behind. This one counts screen refreshes instead, about 14 thousandths of a second each.
wait:
  cmpb $0x86, %ah
  jne 5f
  sti
  pushw %ax
  pushw %cx
  pushw %dx
  testw %cx, %cx
  jz 1f
  movw $5, %cx
  jmp 2f
1: movw $1, %cx
  cmpw $15000, %dx
  jb 2f
  incw %cx
2: movw $0x3DA, %dx
3: inb %dx, %al
  testb $8, %al
  jnz 3b
4: inb %dx, %al
  testb $8, %al
  jz 4b
  loop 3b
  popw %dx
  popw %cx
  popw %ax
  clc
  lretw $2
5: ljmpw *%cs:OLD15
old: .long 0
old15: .long 0
name: .asciz "GRAFX2.EXE"
block: .word 0, 0x80, 0, 0x5C, 0, 0x6C, 0
 .fill 512, 1, 0
top:
.set OLD, old-start+0x100
.set OLD15, old15-start+0x100
.set WAIT, wait-start+0x100
.set HOOK, hook-start+0x100
.set NAME, name-start+0x100
.set BLOCK, block-start+0x100
.set TOP, top-start+0x100
.set PARAS, (top-start+0x10F)/16
