# CLAUDE.md — 4판 캐릭터 제작기 저장소 (MangRyoung/MangRyoung-DnD-4E)

- 사용자에게는 한국어로 답한다. 화면 글도 한국어(영어는 룰 데이터 원문 · 코드 · 파일 이름만).
- 원본은 이 저장소다. 고친 것은 직접 push 하고, 끝나면 알짜 작업 노트에 남긴다.

## 코드 지침 (2026-11-26 망령 「앞으로 수정할 때 코드가 난잡해지지 않게」 — 이 저장소는 2026-12-14 에 정리)

코드 정리(죽은 것 걷기 → 겹친 것 모으기 → 한 줄 함수 풀기 → 큰 파일 나누기)를 2026-12-14 에 마쳤다. 그 모양을 지키는 약속이다. **고치기 전에 읽고, push 전에 아래 「push 전 점검」을 그대로 한다.**

### 쓰는 모양
1. **한 줄에 한 문장.** 함수 하나를 한 줄에 몰아 쓰지 않는다. 들여쓰기 2칸 · 작은따옴표 · 줄 너비 150 (`.prettierrc.json`). 새로 쓴 코드도 같은 모양으로 쓰고, push 전에 `npx prettier@3.8.1 --check .` 가 통과해야 한다. (12-23: 판을 3.8.1 로 못 박았다 — `prettier@3` 만 쓰면 새 판이 나올 때마다 안 건드린 파일의 줄 바꿈이 달라진다. 판을 올릴 때는 다섯 저장소를 같이 올리고 정렬만 한 커밋을 따로 낸다)
2. **함수는 한 가지 일만.** 화면 두 장(100줄쯤)을 넘기면 이름 붙은 작은 함수로 나눈다. 이미 큰 함수(`sheetHtml` · `calcAttack` · `renderSelects` 등)에 기능을 더할 때는 그 안에 줄을 보태지 말고, 새 함수를 만들어 부른다.
3. **같은 일을 하는 코드는 한 벌만.** 요소 찾기 · HTML 글자 피하기 · 소문자 · 파일 내려받기는 `js/util.js`(`D4EUtil`)에 있다 — 파일마다 다시 만들지 않는다. 새로 만들기 전에 저장소 전체(포켓몬 쪽 저장소도)에서 같은 기능을 검색한다. 글을 읽어 판정하는 것은 표 하나 + 판정 함수 하나로(본보기: `fx4e.js` 의 구문 표, `mon.js` 의 `ACTS` · `USES`).
4. **죽은 코드를 남기지 않는다.** 옛 판을 `…Old` 로 바꿔 두거나 주석으로 막아 두지 않는다(git 에 남아 있다). 안 쓰게 된 함수 · 상수 · 인자는 그 커밋에서 지운다. `npx eslint@9 js` 의 「never used」 · 「already defined」 가 새로 생기면 안 된다.
5. **결정 주석은 함수(또는 표) 위에.** `/* 12-14 망령 「…」: 무엇을 왜 */` 꼴로 한두 줄. 결정 주석은 지우지 않는다.
6. **이름은 뜻이 보이게.** 같은 파일 같은 층에 같은 이름을 두 번 선언하지 않는다(뒤의 것이 앞의 것을 덮는다 — 12-14 `USE_KO` 사고: 파워 카드 사용 조건이 영어로 나오던 원인).
7. **기능 고치기와 정리를 한 커밋에 섞지 않는다.** 정리 커밋은 「동작 그대로」여야 하고, 그렇다고 커밋 글에 적는다.
8. **태그 속 처리기(`onclick=` · `onerror=` …)와 줄 안 `<script>` 를 쓰지 않는다**(12-29 망령 「제작물들 보안조치를 전체적으로 검토하자고」). `js/csp.js` 가 막아서 돌지 않는다 — `data-…` 를 달고 js 에서 addEventListener 로 듣는다. 바깥 주소의 js 를 새로 부르면 `js/csp.js` 의 `FROM` 에 더한다. CSP 를 `index.html` 에 `<meta>` 로 바로 적지 않는다(js 를 미리 못 받아 첫 화면이 몇 배 느려진다).

### 큰 파일은 조각에서 고친다
- `js/app/` (28 조각) → `js/app.js`. **조각 폴더에서 고치고** `node tools/parts.js` 로 합친 파일을 다시 만든다. **합친 파일을 직접 고치지 않는다**(다음에 만들 때 사라진다). 첫 줄에 「⚠ 만들어지는 파일」 이라고 적혀 있다.
- 조각은 이름 순서대로 그대로 이어 붙을 뿐이다. 조각 하나는 온전한 js 가 아닐 수 있다(00 이 IIFE 를 열고 20 이 닫는다). 문장 중간에서 조각을 가르지 않는다.
- 조각 첫 줄의 `── 조각 이름.js — 설명 ──` 주석은 지우지 않는다. 새 영역이 생기면 번호 붙은 새 조각을 만든다(한 조각이 4,000줄을 넘기면 가른다). `mon.js` · `enc.js` 가 4,000줄을 넘기면 같은 방식으로(`tools/parts.js` 의 `TARGETS` 에 한 줄).
- 합친 파일을 통째로 정렬했을 때만 `node tools/parts.js --split` 으로 조각에 되돌린다.
- 자료 파일은 정렬하지 않는다: `js/mt_tpl.js` · `js/mon_tpl.js`(맵툴 틀, `tools/extract_*.py` 가 만듦) · `js/mon_ko.js` · `js/mon_ko_w.js` · `js/ko.js`(번역표) · `js/config.js` · `data/`.

### push 전 점검 (차례대로)
1. `node tools/parts.js` → `node tools/parts.js --check`
2. 바뀐 js 마다 `node --check`
3. `npx prettier@3.8.1 --check .` · `npx eslint@9 js` (새 경고 없음)
4. 화면 시험: `node test/ui/pw.js` · `node test/ui/enc.js` · `node test/ui/fold.js` (+ `m` = 모바일) · `node test/ui/ov.js` · `node test/ui/modal.js` · `node test/ui/notes.js` · `node test/ui/mt.js`(PC 내보내기) — 전부 `errors []`. 계산 · 내보내기를 건드렸으면 같은 캐릭터를 처음부터 만들어 시트 · 한 장 요약 · rptok · 조우 맵이 뜻한 대로만 달라졌는지 본다(12-14 노트 745 · 748 의 golden 대조 방식).
5. `sh tools/bump.sh` 로 판 번호를 올린다(`index.html` 의 `?v=` · meta · `version.json`).
6. push → 라이브(mangryoung.github.io/MangRyoung-DnD-4E)에서 데스크톱 · 모바일 둘 다 확인(콘솔 오류 없음 · 고친 화면을 실제로 열어 봄).

### 맵툴과 맞물리는 곳
- 토큰 내보내기(`js/mt.js` · `js/mon_mt.js`)의 속성 이름 · `pw4e` 꼴 · 단추 한 줄 호출은 4판 맵툴 캠페인의 `Lib:4E` 와 짝이다. 바꾸면 Lib:4E 쪽(알짜 노트의 조각 폴더)도 같이 본다.
- 폼(모습 바꾸기 · 12-23): 시트의 `form1~3` · `forms`(`js/forms.js` `D4EForms`)가 PC 토큰 속성 `forms4e` 와 「폼 보관 · 이름」 토큰으로 나간다. 조건 표 `WHEN` 의 열쇠는 맵툴 토큰 상태 이름이고 Lib:4E 속성 `form_when` · 매크로 `form_list` · `form_auto` 와 짝이다. 시험은 `node test/ui/forms.js`.
- 사냥 자료(12-29 망령 「Lib:Wild 로 새로 만들어서 관리 · 제작기랑은 서로 연계」): 몬스터의 `wild`(부위 · 반응 카드 · 분노 · 재료 · 고리 칸 수, `js/wild.js` `D4EWild`)가 토큰 속성 `wild4e` 와 「사냥 시작」 단추로 나간다. 짝은 Lib:Wild 의 `wild_init` · `wild_edit` · `wild_save` · 속성 `tr_ko`(조건 열쇠). 고치는 화면은 `js/wild_ui.js`(12-29 망령 「시각적으로 몬스터 그림 세워놓고 부위를 파생시키거나 … 파워 같은걸 연관하거나」: 그림 위의 부위 핀 · 카드 모양 · 불꽃 눈금, 글칸 목록으로 되돌리지 않는다), 조건 아이콘은 `js/wild_icon.js` 한 벌뿐이고 Lib:Wild 속성 `tr_ic` 도 여기서 뽑는다. 부위 · 카드 · 분노의 `pw` 는 이어 둔 파워 이름이고 맵툴 `wild_pw` 가 읽어 실제 공격에 반영한다. 부위의 `rd`(성한 동안 받는 피해 −N) · `mv`(깨지면 이동력 −N)는 Lib:Wild `wild_guard` · `wild_mov` 가 셈한다. 시험은 `node test/ui/wild.js`(+ `m`). 룰(12-30 망령 「먼저 고칠 여섯 가지」 · 「시프트로 너무 쉽게 벗어나는거 아닌가?」): 조건 `ts_*` 는 「턴을 마침」(시작한 자리에서 한 칸 이내면 그대로로 침), `wild4e.cap` = 라운드당 반응 카드(비우면 1) — Lib:Wild `wild_cap` 이 멍함 1 · 기절 0 으로 줄인다.
- 늘 켜진 능력 · 파워 강화(12-29 망령 「험지 무시, 밀림 줄임, 지속 피해 내성 +5, 이동력 두 배는 글로만 있고 … 이런 패시브도 적용 있어야지 · 파워 첨부도 · 기존 파워의 강화나 변형도 · 위에 몬스터 기믹도」): `상시: 저항 · 취약 · 재생 · 이동력 · 험지무시 · 밀림감소 · 내성보너스 · 면역 · 강화 …` 와 `막기 · 횟수 · 이동 2배 · 아군모두` 는 `js/fx4e.js` 가 토큰 속성 `pm4e` 의 `ps` 줄(`D4EFx.alwaysRow`) · `tr4e` 의 `kk` 줄(`triggerRow`)로 낸다. 짝은 Lib:4E 의 `ps_all` · `ps_sum` · `pw_mod` · `pw_fit` · `tr_run` 과 Lib 속성 `js_fx4e` · `js_fx_build`(이 저장소 파일의 사본 — 문법을 고치면 다시 넣는다), 험지 셈은 Lib:4E `terr_move` · 표시는 `terr_set`(12-29 낮에 Lib:Wild 에서 옮김 — 대투기장과 아마조나 릴리가 같이 쓴다). 새 줄을 만들면 조합기(`js/fx_build.js`) · 추천기(`js/fx_ko.js`)까지 같이. 시험은 `node test/ui/fxko.js`.
- 사냥 칸의 자동화(12-29): 부위 `fon`(성한 동안) · `foff`(깨진 뒤), 카드 `fx`, 분노 `fx` 글이 `wild4e` 의 `ps` · `bps` · `bfx` · `fx` 로 나가고 Lib:Wild `wild_ps` · `wild_fx` 가 돌린다. 「강화」 를 고르지 않고 적으면 그 자리에 이어 둔 파워. 시험은 `node test/ui/wildfx.js`(+ `m`).
- 전투 우위(01-01 망령 「CA 자동화도 좀 할 수 있었으면 좋겠는데」 · 「아군 모두에게 전투 우위도 있어」): 구문 `전투우위 나에게 | 아군에게 | 모두에게 [한번]` · `전투우위 얻기 [아군모두] [한번]` · `전투우위 이공격` · `상시: 전투우위 [조건]`(`js/fx4e.js` `advantageOp` · `advantageOut`, 글에서 읽는 것은 `advantageKo` 한 곳)이 걸린 줄의 `fl`(`caMe` · `caAl` · `caGet`) · `k:'caa'` · 늘 켜진 줄의 `cag` 로 나간다. 맵툴 짝은 Lib:4E `ca_why`(대상 상태 · 협공 · 투명 · 숨음까지 판정하는 곳은 여기 하나, 까닭이 여럿이어도 +2 한 번) · `ca_flank` · `ca_cells` · `ca_opp` · `fx_side` · `pm_mods`. 시험은 `node test/ui/fxko.js` · `pas.js`.
- 치명타 추가 주사위(01-01 망령 「무기 크리티컬 추가 다이스 설정하는 방법 없음?」): 시트 장비의 무기 · 도구 칸에 적은 `eq.crit`(main · off · impl)이 마법 물품의 「치명타」 글보다 먼저다(`js/app/05_crit_dice.js`). 맵툴 `CritRoll` 은 「per plus」 를 강화 수만큼 곱하고 High Crit 까지 더한 줄이다. 시험은 `node test/ui/crit.js`(+ `m`).
- 능력치 고르기(01-02 망령 「퓨어 글로우처럼 데미지 공식이 int or wis or cha같은거면 애가 계산을 못하더라. 그런거 선택할 수 있게 해줘」): 파워 글의 「지능 · 지혜 · 매력 중 하나」 묶음을 읽는 곳은 조각 `05_ability_pick.js` 하나(영어 · 한국어). 고른 것은 `ch.abPick[파워 id]`, 안 골랐으면 수정치가 가장 높은 것이고, 명중 · 피해 · 맵툴로 나가는 명중/빗나감/효과 글 · 자동화 추천이 같이 따른다. 시트에 칸을 더할 때는 `docOf` · `applyDoc` · `teamBuilt` · `mtDataOf` · `VKEYS` 다섯 곳을 같이. 시험은 `node test/ui/ab_pick.js`(+ `m`).
- 고르기 창의 비교(01-02 망령 「현재 골라진거 표시해주고 교체 예정인거랑 비교하기 쉽게 해줘」): 조각 `13_picker_compare.js` 한 벌을 선택 칸(`openPicker`)과 장비 칸(`openSlot` → `openSearch` 의 `now`)이 같이 쓴다. 지금 것은 목록 맨 위 붙박이(`pinNow`), 다른 것을 누르면 바꾼 셈의 캐릭터(`ch2`)를 `E.build` 로 다시 내서 달라지는 수치 · 공격 · 딸린 것과 두 것의 칸을 표로, 카드 두 장을 나란히 보인다. 표의 칸은 카드와 같은 `cardCells` · `mechCells` 를 읽는다(카드에 칸이 늘면 표도 따라온다). 시험은 `node test/ui/pick_cmp.js`(+ `m`).
- 확정 명중(12-30 망령 「원거리 광역기로 표시는 뜨는데 명중굴림을 안하는 기능도 있으면 좋을것 같거든요 · 확정명중류들」): 공격의 `vs` 가 `확정` 이면 굴림 없이 고른 대상 모두에게 맞는다. 시트 파워는 조각 `05_sure_attack.js`(`isSureText` · `asSure`), 아르마는 `js/arma_atk.js`, 몬스터는 `js/mon.js`(「확정 명중;」), 기믹은 `js/enc_gim_ed.js` 가 읽는다. 맵툴 짝은 Lib:4E `atk_fin`(`ac_aut`) · `atk_pick` · `atk_block`(막기 못 함) · `sheet` · 속성 `js_pwed`. 시험은 `node test/ui/sure.js`(+ `m`).
- 상태 이름(01-01 망령 「투명화 상태 아이콘 업어?」): `js/fx4e.js` `ST`(이름 → 맵툴 상태)에 줄을 더하면 Lib:4E `fx_add` · `fx_ui` · `sheet` 의 상태 목록 맨 뒤와 Lib 속성 `js_fx4e` 에도 같은 순서로 더하고(번호로 맞물린다), `js/statdb.js` 의 설명 · 아이콘(`img/cond/`)도 같이 더한다. 맵툴 상태 그림은 캠페인 속성에 있고, 채팅 명령 `/loadtokenstates` 로 적힌 상태만 바꿔 끼운다(노트 916).
- 영역 전개(12-30 망령 「광역으로 영역전개 하는 파워라던가도」): 구문 `영역 이름 [지속] | 폭발 2 | 적 | 험지 | 유지 간략 | 따라감 | 진입·시작: 피해 5 화염 | 안: 상태 실명 | 안: 보정 AC-2`(`js/fx4e.js` `zoneOp` · `zoneOut`, 글에서 읽는 추천은 `js/fx_zone.js`)이 `k:'zone'` 줄로 나가고, Lib:4E 의 `zone_put` · `zone_turn` · `zone_move` · `zone_sync` · `zone_expire` · `zone_ui` 가 맵에 판을 깔고 돌린다(자료는 Lib 속성 `zone4e`). 굴림 없는 피해 `피해 5 화염`(`k:'dmg'`)도 여기서 생겼다. 크기를 안 적으면 파워의 거리 글을 따른다. `js/fx4e.js` · `js/fx_build.js` 를 고치면 Lib 속성 사본도 다시 넣는다.
- 불러내기(12-30 망령 「미니언 같은 적을 전투에 부르기 · 드루이드 같은 소환물은 관리가 현재 안되는가 보더라 · 소환물 스펙 편집도 당연히 쉽게 되겠지? · 이미지도 넣을 수 있겠지」): 구문 `소환 이름 [수] | 미니언(소환수 · 오브젝트) | HP 40 | 방어 AC+2 | 이동 5 | 공격 혀 지혜 vs 반사 1d8+건강 | 명령 이름: 글 | 있는 동안: … | 쓰러지면 1칸: …`(`js/fx4e.js` `summonOp` · `summonOut`)이 `k:'sum'` 줄로 나간다. 소환 파워의 글에서 읽는 것은 `js/fx_sum.js`, 스펙 칸 · 그림은 `js/sum_ui.js`(구문 줄이 원본이고 칸은 그 줄을 고쳐 쓴다. 12-30 망령 「두개 다 ui와 디자인 개선」: 몬스터 카드처럼 색 머리 · 수치 표 · 공격 · 나머지 차례이고 맵툴 창 `sum_ui` 도 같은 차례와 색 — 회색 칸을 늘어놓던 옛 모양으로 되돌리지 않는다. 소환 줄만 든 구문 칸은 접고 「구문으로 보기」 로 편다), 그림은 토큰 속성 `sum_pics` 와 「소환 그림 · 이름」 토큰으로 나간다. 맵툴 짝은 Lib:4E `sum_put` · `sum_make` · `sum_stat` · `sum_ui` · `sum_save` · `sum_die` · `sum_sync` 와 속성 `js_pwed`(파워 고치기 창의 줄 이름). 영역의 `대상 발밑` · `걷힐 때:` 도 이때 생겼다. 시험은 `node test/ui/sum.js`(+ `m`).
- 태세 · 분출 · 버티기(12-30 망령 「1~2칸 이동으론 쉽게 무력화 당하지 않아야함 · 특정 구간 대미지컷 · 페이즈 전환으로 인한 연출 · 분노가 다차면 분출 효과가 발동」): `wild4e.hold`(강제 이동 −N, 비우면 단독 2 · 그 밖 1) · `ph`(태세 줄, 2태세부터 한 줄씩 8태세까지: 문턱 · 대미지컷 · 연출 글 · 효과 · 계속) · `rage.who · ck · act`(누구에게 · 판정 · 추가 행동)를 `js/wild.js` `packStance` · `packBurst` · `holdOf` 가 낸다. 비워 둔 몬스터도 기본값(67 · 33%)으로 돈다. 12-30 망령 「태세 갯수는 자유롭게 쪼갤 수 있겠지?」: 줄 수만큼 태세가 있고 빈 줄이면 태세 없음, 카드의 `st` 는 `3` = 3태세에서만 · `-3` = 3태세부터이고 태세를 끼우거나 빼면 따라 밀린다(`renumber`, 맵툴 고치기 창은 `wild_save`). 시험은 `node test/ui/stance.js`(+ `m`). 반응 카드는 모든 몬스터가 라운드 1장이 기본이고, 다 쓴 뒤에 조건이 맞으면 분노 +1. 짝은 Lib:Wild `wild_ph` · `wild_stance` · `wild_gate`(대미지컷) · `wild_burst` · `wild_roll` · `wild_guard` · `wild_cap`, Lib:4E `hp_apply`. 분노는 한 공격에 +1 까지, 같은 파워의 두 번은 「두 번 연속」 이 아니고, 깨진 부위로 못 쓰게 된 파워의 카드는 빠진다. 12-30 아침 망령 「제안 좋네」: 문턱을 넘긴 피해는 절반만 들어가고(`wild_gate` — 한 방에 태세 둘을 건너뛰거나 쓰러지지는 않음), 태세가 바뀔 때 나쁜 상태 하나를 떨치고(`wild_shed` · 끄기는 `ph[].sh = 0`), 「시선 끌기」는 이동 행동 · 라운드 한 번(`wild_lure`). 룰을 바꾸면 플레이어용 그림 가이드(노트 저장소 `guide/hunt.html`, `js/wild_icon.js` 를 불러 쓴다)도 같이 고친다.
- 아르마에 파워 붙이기(12-29): `js/arma_grant.js` 가 `el.r` 에 `["grant", {name, type:'Power'}]` 를 적고, 그 파워는 맵툴에서 아르마를 넣고 뺄 때 같이 켜지고 꺼진다(`06_mtdata.js` `grantTag`). 시험은 `node test/ui/arma_grant.js`(+ `m`).
- 아르마 보상 전용 · 강화(12-29 망령 「마을 성장 보상은 아르마 강화/추가로 할 것 같아」): 강화판은 따로 만든 아르마 한 장이고, `ARMA_OPS.up`(from → id)이 가진 사람 것만 바꾼다. `sp['얻는 길'] = '보상'`(`D4EArma.isReward`)은 PL 의 고르기 · 아르마 DB · 맵툴 가방에 가진 사람에게만 나온다. 만드는 화면은 세션 노트의 대장간(`js/d4_craft.js`). 시험은 `node test/ui/arma_up.js`.
- 그림 · 업로더(12-25): 「업로더」 탭은 웹툴 저장소의 업로더 장(`/oremas/cutter/index.html?tool=d4e`)을 그대로 띄운다(조각 `10_picin.js` `openUpTab` — 고칠 것은 웹툴에서, 여기는 `UP_PAGE` 판 번호). 고르기의 그림 탭 이름은 「포트레이트」, 시트 머리의 포트 · 토큰을 누르면 `picMenu`(자르기 · 받은 그림 · 파일). 시험은 `node test/ui/up.js` · `node test/ui/picin.js`(옆 폴더에 `../oremas`).
- 몬스터 그림(01-01 망령 「네모나게 할 수 있는 버튼도 · 스탠디로도」): 그림 칸은 `js/mon_pic.js`(`D4EMonPic`) 한 벌이고 몬스터 고치기와 조우 판이 같이 쓴다. 문서 칸은 `img`(둥글게 · 네모가 같이 쓰는 정사각) · `imgSd`(스탠디 — 투명) · `imgFull`(스탠딩 전신 — 맵툴 토큰의 스탠딩 자리) · `imgShape`(`round` · `square` · `standee`, 없으면 둥글게). 그림을 보이는 곳은 `D4EMonPic.imgTag`, 맵툴 그림은 `tokenPng` 로만 만든다. 시험은 `node test/ui/mon_pic.js`(+ `m`).
- 몬스터 스탯 PNG(01-01 망령 「몹 스텟시트 png 이미지 한장으로」): `js/mon_shot.js`(`D4EMonShot.open`)가 스탯 카드 `D4EMon.block` 을 그대로 그린다. 카드에 칸을 더하면 저절로 따라오지만, html2canvas 는 `color-mix()` · `object-fit` 을 모르니 `.mblock` 안에서 쓰지 않는다. 화면을 PNG 로 그리는 것은 `D4EUtil.shootPng` 한 벌(한 장 요약도). 시험은 `node test/ui/mon_shot.js`(+ `m`).
- 내 이미지(12-30 망령 「세션노트 제작기 4판 모두」): 업로더 탭 안의 「내 이미지」(관리자만 · 웹툴 `js/imgbox.js`). 4판 그림은 시트 · 몬스터 · 조우 문서 안에 담겨 있어 거기서는 보기만 한다(문서에서 바꾸면 같이 사라진다). 읽는 칸은 웹툴 `js/imgbox_data.js` `listD4e` — 그림 칸을 새로 만들면 거기도 더한다.
- 패시브 효과 화면(12-27): 「묶음 편집」 화면은 없앴다. 보는 화면에서 끌어 옮기고 눌러 고친다(조각 `17_passive_ui.js`, 자료 · 추천은 `17_passive.js`). 패시브 구문의 「명중: · 빗나감: · 치명타:」 줄은 내보낼 때 모든 무기 공격 파워에 얹힌다(`06_mtdata.js` `pasHitOps`, 아르마는 빼고). 시험은 `node test/ui/pas.js`(+ `m`).
- 맵툴 1.18 은 토큰 그림 자리가 토큰 · 초상 · 스탠딩 셋뿐이다. 컷신은 「컷인 보관 · 이름」 GM 층 토큰으로 나간다(`keeperXml`).

## 세션 노트와의 연동 (2026-12-16)
- 세션 노트(MangRyoung/mangketmon-notes · `js/d4_*.js`)의 룰 시스템 「D&D 4판」 캠페인이 이 제작기의 시트 · 팀 · 조우를 읽는다. 들어오는 주소는 `js/app/20_from_notes.js` 머리글에.
- 노트는 룰 데이터를 받지 않는다. 시트 요약 `sum`(+ `sum.ko` 한국어 이름표 · `js/app/03_summary.js`)과 조우 요약 `sum`(`js/enc.js` `sumOf`)만 읽으므로, 이 두 모양을 바꾸면 노트의 `js/d4_maker.js` 도 같이 고친다.

## 로그인 (2026-12-29)
- 로그인 · 저장 잠금(12-29 망령 「디코 인증으로 바꿔서 관리하지?」 · 「DB가 관리 더 중요해」): 웹툴의 `js/dcauth.js`(`OM_DC`) 한 벌을 불러 쓴다. 공유 DB `docs` 에 쓰는 요청은 꼭 `OM_DC.fetch` 를 거친다(로그인 표를 붙인다). 서명은 로그인하면 계정에 붙은 것을 쓴다(조각 `14_sign_gm.js`).
- 조우 · 만든 몬스터의 「볼 사람」(12-30 망령 「아마조나 릴리랑 운명의 대투기장 따로 나누고 거기도 권한 따라 안보이게 해」 · 「대경기장쪽은 비단화살 외엔 못보게. 나 포함.」): 맨 위 조우 폴더가 캠페인이고, 폴더 문서 `see`(4판 서명 해시 목록 · `'*'` = GM 모두)에 든 GM 에게만 그 안의 폴더 · 조우 · 맵 · 몬스터(`mon.fold`)를 **DB 가** 준다(웹툴 저장소 `supabase/patch_2026-12-30_4판조우권한.sql`). 관리자라고 더 보이지 않는다. 폴더 밖의 것은 만든 사람(`own` — 서버가 적는다)만. 그래서 kind `dnd4e_enc*` · `dnd4e_mon` 은 읽을 때도 꼭 로그인 표가 붙어야 한다(`OM_DC.fetch`), 로그인 없이는 빈 목록이 온다. 아르마(같은 날 망령 「아르마도 구분해둬」)는 세팅으로 나뉘고 화면 이름은 세팅의 `camp`(`js/presets.js` · `D4EHouse.campName`). 폴더 문서의 `set` 이 그 세팅을 가리키면 「보상 전용」 아르마(`dnd4e_house`)도 그 폴더의 볼 사람에게만 온다 — 캐릭터가 가졌거나(`eq.arma` · `armaBag`) 노트에서 도안을 공개하면 모두에게 열린다. PL 이 고르는 보통 아르마는 가리지 않는다(시트가 써야 하니까). 화면은 `js/enc_fold.js` · `js/enc_see.js`(볼 사람 고르기) · `js/mon.js`(캠페인 칸). 시험은 `node test/ui/enc_see.js`(+ `m`).
