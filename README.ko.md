## 외부 AI 채팅으로 게임 제작 (MCP)

내장 LLM 제작실을 제거하고 게임 터널의 `/mcp`로 게임 조회·개발·등록·수정을 제공합니다. 관리자 화면에서 주소를 복사하고 AI 서비스에 OAuth 자동 등록 방식으로 연결합니다. 로그인 승인은 분리된 회원용 HTTPS 주소를 사용합니다. [연결 안내와 제한](docs/MCP_GUIDE.md)을 읽으세요. 한국 계정의 Gemini 일반 웹앱 연결은 서비스의 지역 제한에 영향을 받습니다.


# BillionArcade (게임 포털)

[English](README.md) | **한국어**

## 기본 구성과 언어 선택

루도·마작·블록 퍼즐·미니 팩토리·미니 카트·포인트 윙 6종을 포함하며, 설치 파일 기본 게임은 3종(루도·마작·블록 퍼즐)입니다. [GitHub Releases](https://github.com/OnTechnologyCo/BillionArcade/releases)에서 `BillionArcade-Setup.exe`를 내려받아 바로 설치하거나 `node server.js`로 실행할 수 있습니다.

메인·관리자·회원 화면 상단에서 **한국어 / English**를 선택하세요. 입력 내용과 대화를 유지하며 브라우저가 선택을 기억합니다. 트레이의 **Language / 언어** 메뉴와 설치 화면 오른쪽 위에서도 전환합니다. 새 AI 설명은 요청 시 선택한 언어를 따르고, 기존 대화·사용자 작성 정책·상품 설명은 원문을 유지합니다. 게임은 메인에서 선택한 브라우저 언어를 따릅니다.

소스 이용 조건과 외부 컴포넌트 고지는 [LICENSE](LICENSE), [외부 고지](THIRD_PARTY_NOTICES.md), [개인정보](PRIVACY.md), [보안](SECURITY.md)을 확인하세요.


http://localhost:18188 (외부 주소는 config.json의 publicUrl)

기본 설치 게임은 **루도·마작 솔리테어·블록 퍼즐 3종**입니다.

메인 하단 또는 트레이의 **관리자 · MCP 연결**에서 관리자 로그인 후 MCP 주소와 터널을 관리합니다. 기본 관리자 주소는 `http://127.0.0.1:18189`입니다. 게임 제작은 외부 AI 채팅에서 진행하며 서버에 API 키나 CLI 로그인이 필요하지 않습니다.

설치본의 파일도 LLM이 수정할 수 있습니다. 메인 화면 수정본은 `data/hub/index.html`에 두면 업데이트 때 보존됩니다. 상세 구조·MCP 설정·외부 HTTPS·터널 연동은 [PORTAL_DEV_GUIDE.md](PORTAL_DEV_GUIDE.md), 사용자 절차는 [MANUAL.html](MANUAL.html)을 참고하세요.

```
games/
├─ server.js          포털 서버 (node server.js, 포트 18188)
├─ hub/index.html     메인 페이지 (게임 목록)
├─ admin/, lib/       관리자, MCP 연결
├─ data/              관리자 설정·대화·메인 수정본 (비공개, 업데이트 때 유지)
├─ tray/              트레이 프로그램 (서버 실행·감시, 게임 가져오기·관리)
├─ import/            가져오기 폴더: 게임 zip을 넣으면 자동 등록 (결과는 done/, failed/)
├─ titles/<id>/       게임 1개 = 폴더 1개
│   ├─ index.html     필수. /<id>/ 로 접속됨
│   ├─ game.json      필수. 없으면 목록에 안 나옴
│   └─ cover.svg|png|jpg|webp   목록 썸네일, 5:3 비율 권장 (선택)
├─ logs/              server.log, tray.log, import.log
├─ _backup/           교체된 옛 버전
└─ _trash/            삭제한 게임 (복구 가능)
```

## 새 게임 추가

1. `titles/` 아래에 폴더를 만든다. 폴더명이 URL이 된다(영문 소문자·숫자·하이픈, 예: `snake-2048`).
2. 폴더 안에 `index.html`을 넣는다. 다른 파일은 상대경로로 참조한다(예: `./game.js`).
3. `game.json`을 넣는다. 만드는 동안에는 `"hidden": true`로 두고, 완성되면 false로 바꾼다.
4. 게임 화면에서 메인으로 돌아가는 링크(`href="/"`)를 넣는다.

서버를 재시작할 필요는 없다. 메인 페이지는 요청할 때마다 `titles/` 폴더를 다시 읽는다.

### game.json

```json
{
  "title": "Example Puzzle",
  "description": "카드에 두 줄까지 표시되는 설명",
  "category": "퍼즐",
  "tags": ["퍼즐", "캐주얼"],
  "color": "#8a2ee6",
  "added": "2026-09-16",
  "order": 10,
  "progress": { "key": "example_puzzle_level", "label": "레벨 {v} 진행 중" },
  "hidden": false
}
```

| 필드 | 설명 |
|---|---|
| title | 카드 제목. 없으면 폴더명을 쓴다 (game.json 파일 자체는 필수) |
| description | 카드 설명 |
| category | 메인 페이지 카테고리. 구글 플레이 분류를 따른다: 액션, 아케이드, 퍼즐, 캐주얼, 보드, 카드, 스포츠, 레이싱, 전략, 방치형, 단어, 멀티플레이. 목록에 없는 이름을 쓰면 새 카테고리로 뒤에 붙고, 비우면 "기타"가 된다. 아이콘·색·순서는 hub/index.html의 CATEGORIES에서 정한다 |
| tags | 태그 목록 |
| color | 카드 강조색. 썸네일이 없을 때 배경색으로도 쓴다 |
| added | 추가한 날짜. 14일 동안 NEW 배지가 붙는다 |
| order | 작을수록 앞에 나온다(기본값 1000). 같으면 최근에 추가한 게임이 앞에 나온다 |
| progress | 게임이 localStorage에 저장하는 키. 값이 있으면 카드에 진행 상황을 표시한다 |
| hidden | true면 목록에서 숨긴다(URL로는 접속 가능) |

## 게임 가져오기 (권장)

게임 패키지는 `index.html` + `game.json`(+ `cover.*`, 기타 파일)을 담은 **zip**이다. 파일은 zip 최상위에 두거나 폴더 하나 안에 넣는다.
게임 ID는 game.json의 `"id"`를 쓰고, 없으면 그 폴더명 또는 zip 파일명을 쓴다.

- **자동:** `import/` 폴더에 zip을 넣으면 트레이가 3초 안에 검사하고 등록한다. 같은 ID가 있으면 옛 버전을 `_backup/`에 보관하고 교체한다. 결과 zip은 `import/done/`으로, 실패한 zip은 `import/failed/`로 옮기고 실패 이유를 같은 이름의 .txt에 남긴다.
- **수동:** 트레이 오른쪽 클릭 → **게임 관리** 창에서 zip이나 폴더로 가져오기, 공개/숨김 전환, 삭제(`_trash/`로 이동), 사이트에서 열기를 할 수 있다.

서버는 요청마다 `titles/`를 다시 읽으므로 어떤 경우에도 재시작이나 빌드가 필요 없다.

## 트레이 프로그램

`tray/start-tray.vbs`가 `tray/ArcadeTray.ps1`을 창 없이 실행한다. 윈도우 시작프로그램에 바로가기 "억만 아케이드 서버"가 등록돼 있어서 로그인하면 자동으로 켜진다.

- 아이콘 색: 초록 실행 중 / 주황 시작 중 / 회색 중지 / 빨강 오류. 더블클릭하면 사이트가 열린다.
- 서버가 죽으면 다시 켠다. 1분 안에 5번 죽으면 재시작을 멈추고 빨간 아이콘으로 알린다.
- 메뉴: 상태·가동 시간, 사이트 열기, 관리자·MCP 연결, 최초 관리자 코드, 주소 복사, 게임 관리, 가져오기 폴더, 서버 재시작/중지, 로그 폴더, 자동 실행 켜기/끄기, 종료.
- `.ps1` 파일은 Windows PowerShell 5.1에서 한글이 깨지지 않도록 **UTF-8(BOM)** 으로 저장한다.

## 서버 재시작

트레이 메뉴 → **서버 재시작**. 트레이가 꺼져 있으면 `tray/start-tray.vbs`를 실행한다.

## 설치 파일 (다른 PC에 설치)

`dist\BillionArcade-Setup.exe` 파일 하나로 설치한다. Node.js 런타임과 기본 보드·타일 게임 3종이 들어 있다. 외부 AI 채팅의 MCP 연결을 사용하므로 서버에 LLM CLI/API 키는 필요하지 않다.

- 마법사에서 설치 폴더(기본: `%LOCALAPPDATA%\BillionArcade`, 관리자 권한 불필요), 포트, 외부 접속 주소, 자동 실행, 방화벽 열기, 바탕화면 바로가기, 설치 후 실행을 고른다.
- 시작 메뉴 및 '앱 및 기능'(프로그램 추가/제거)에 등록된다. 제거는 `uninstall.exe`이며, 추가한 게임과 설정을 남길지 물어본다.
- 이미 설치된 PC에서 다시 실행하면 업데이트된다. 추가 게임, `config.json`의 기타 설정, `data/`의 관리자·대화·메인 수정본을 유지한다.
- 조용히 설치: `BillionArcade-Setup.exe /S /dir=경로 /port=18188 /url=http://주소:18188 /noautostart /nofirewall /nodesktop /norun`
- 조용히 제거: `uninstall.exe /S [/keepdata]`

### 설치 파일 다시 만들기

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File installer\build.ps1
```

Windows 기본 .NET Framework 컴파일러(`csc.exe`), Node.js(24+), Go(터널 모듈 빌드용)를 사용한다. 결과는 `dist\BillionArcade-Setup-<버전>.exe`와 `dist\BillionArcade-Setup.exe`다. 설치 데이터는 `server.js`, `hub`, `admin`, `lib`, `tray`, 기본 게임 3종, Node.js, 터널/HTTPS 모듈, 문서로 구성된다. 게임 선정 목록은 `installer/default-games.json`에 있다.

## 나만의 게임 제작 플랫폼

운영자는 외부 MCP 채팅에서 게임을 만들고 수정합니다. 관리자 **회원 · 상점 운영**에서 게스트/가입 정책·상품을 설정하고 방문자용 `/account` 화면을 공개하세요. 회원 서비스 기본 포트는 **18191**이며 게임/관리자와 별도 출처입니다. 현재 상점은 실제 청구 없는 **테스트 결제**입니다. 실결제 PG·소셜 로그인·기존 게임 저장 연동은 포함되지 않습니다. 사용법과 G123 공개 흐름 분석: [PLATFORM_GUIDE.md](PLATFORM_GUIDE.md).

검증 결과: [VERIFICATION.md](docs/VERIFICATION.md). 터널 설정 안내: [TUNNEL_PROVIDERS.md](docs/TUNNEL_PROVIDERS.md).

## SSHTunnel 외부 접속

트레이 **SSHTunnel 외부 접속 설정 / Tunnel** 또는 관리자 **터널 연결 설정**을 엽니다. 서버 PC에서 관리자 로그인 후 중계 SSH 주소·계정·인증키·호스트 지문을 입력하고 터널 사용을 저장하세요. 기본은 비활성입니다. 게임 및 선택한 회원 서비스를 각각 별도 HTTPS 주소로 연결하며 게임 주소의 /mcp를 공개하고 회원용 터널에서 로그인 승인을 처리합니다. 관리자 설정 화면은 자동 공개하지 않습니다. 발급 주소는 트레이 열기/복사와 회원 링크에 즉시 반영됩니다. 원래 publicUrl 설정은 변경하지 않습니다. [상세 설정·보존·검증](docs/SSHTUNNEL.md).

---

## 후원 안내 (선택)

BillionArcade는 MIT 라이선스로 무료 공개되는 오픈소스 프로젝트입니다. 프로젝트가 도움이 되셨다면 아래 지갑 주소로 자율 후원해 주실 수 있습니다.

- **Solana (SOL):** `3VdRemV8svZY9nW2aYDYzcYhWLk7QagDauGnKx2jRVhH`
- **Ethereum (ETH):** `0x99999999237697756C8f7933A7c849F267ee7349`
- **BNB Smart Chain (BNB):** `0x99999999237697756C8f7933A7c849F267ee7349`
