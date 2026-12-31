# What is inside, and under which terms

index.html, app.js, drives.js, machine.js, the models and their pictures, the DOS menu, guide and batch files, and everything in C:\DEMO were made for this computer. So was C:\DOS\MOUSE320.COM, a small helper that corrects the mouse in GrafX2; its source is mouse320.s. No Microsoft, IBM or other commercial software is included, and no real product's design, name or badge.

## The engine

DOSBox-X, GPL version 2 (emulators-GPL2.txt), as built by the js-dos project ("emulators" 8.5.3). emulators.js is unmodified, and so is wdosbox-x-jspi.bin, which is its wdosbox-x-jspi.wasm compressed with gzip. wdosbox-x-jspi.js is changed by engine-changes.py, which is included: file dates, open-file marks, links for swapping disks, and a message when a file is read or written, for the disk lamp. font.json holds the letter shapes of its text screen, used to copy text.

## Programs on drive C:

All unmodified, and all may be passed on.

| Program | Version | Terms |
|---|---|---|
| Doszip Commander (MC) | 2.70 | GPL 2 or later |
| GrafX2 (PAINT) | 2.2 | GPL 2. Its font Tuffy is public domain |
| FoxCalc (CALC) | 0.92 | GPL 2 |
| FreeDOS Edit (EDIT) | 0.9b | GPL 2 |
| Bywater BASIC (BASIC) | 3.30 | GPL 2. DOS4GW.EXE beside it is really the CauseWay extender 3.49, public domain |
| MEM | 1.12 | GPL 2 |
| FreeBASIC (RUN), a part of it | 1.10.1 | Compiler GPL 2 or later. Its libraries LGPL 2 or later (LGPL2.1.txt) with an exception: programs you make with it are yours |
| GNU assembler and linker (AS, LD) | 2.35.1 | GPL 3 (GPL3-binutils.txt) |
| GCC support libraries | from GCC 9.3.0 | GPL 3 with the GCC Runtime Library Exception (GCC-runtime-exception.txt) |
| DJGPP C library and start-up files | 2.05 | DJGPP-library.txt |
| CWSDPMI | r7 | CWSDPMI.txt. You have the right to its source and updates |

GPL 2 is in emulators-GPL2.txt, and on the computer itself in C:\LICENSES.

## Source code

These are the exact versions. The SHA-256 sums are of the archives we keep.

| Archive | What | Where it comes from |
|---|---|---|
| dosbox-x-788fde99-source.tar.gz<br>`e72d7c1ec66ae254b3290b859c3083016812c51f95d05b4466be1584fca7d4c4` | DOSBox-X, the engine | https://github.com/js-dos/dosbox-x, commit 788fde99d3d451eab3621009186e5abe516f2b9c |
| js-dos-emulators-8.5.3-source.tar.gz<br>`0d6425b58d20176da0aa089a3d883557c28933a38266eb1660bd82b72d97cc18` | js-dos emulators, which builds DOSBox-X for the web | https://github.com/caiiiycuk/emulators, tag v8.5.3 (its README has the build steps; its submodules are pinned there) |
| doszip-v4.01-source.tar.gz<br>`477fb3ca95ec92235f9cdeda889bf11a4f76c9cfcb89d7f58a2cc4d8a42d8141` | Doszip Commander 2.70, in src/dos | https://github.com/nidud/doszip, tag v4.01 |
| freedos-grafx2-2.2.zip<br>`31c678629ca647a951decda1aa3b39337dd1c9bc40270c2de778b001bb0d8096` | GrafX2 2.2 for DOS, in source/ | https://github.com/deverac/grafx2-dos |
| freedos-foxcalc-0.92.zip<br>`1bcb7d93d078b896584d5236dcd648ab50b311151fe02efcb9d1d1498d12398e` | FoxCalc 0.92, in source/ | https://sourceforge.net/projects/foxcalc/ |
| freedos-edit-0.9b.zip<br>`0fc1ccbe94b711c81aa7711d01c0ca35e66e8e7ba2f2363c46ce8fa0cc23fd43` | FreeDOS Edit 0.9b, in SOURCE/ | https://gitlab.com/FreeDOS/base/edit-freedos |
| freedos-bwbasic-3.30.zip<br>`ceee15cd8fb354754e40a9b0312ec359cf511fc6cb0d19bb56dfb8b3892e7052` | Bywater BASIC 3.30, in SOURCE/ | https://gitlab.com/FreeDOS/devel/bwbasic |
| freedos-mem-1.12.zip<br>`10cfa8ac421bfa5d26bdcdb71dc104e8848f6437ac89c8c695528090c42420cc` | MEM 1.12, in SOURCE/ | https://gitlab.com/FreeDOS/base/mem |
| fbc-1.10.1-source.tar.gz<br>`4e343f19fab9adfd9a671493f52a941d14af4aec6778e2a3b0da3ec54e50a776` | FreeBASIC 1.10.1, compiler and libraries | https://github.com/freebasic/fbc, tag 1.10.1 |
| bnu2351s.zip<br>`d9a3f4771ebb7d6ecef5f26761acb9321c46017ec37d4b0978bee322492bbd1f` | GNU binutils 2.35.1, DJGPP port r1 (AS and LD) | DJGPP archive, current/v2gnu |
| djlsr205.zip<br>`80690b6e44ff8bc6c6081fca1f4faeba1591c4490b76ef0ec8b35847baa5deea` | DJGPP C library 2.05 | DJGPP archive, current/v2 |
| csdpmi7s.zip<br>`882d29200a720ef5ad3591afc27f7d66a5fc575dddcd6590acea346813aa6d7f` | CWSDPMI r7 | DJGPP archive, current/v2misc |
