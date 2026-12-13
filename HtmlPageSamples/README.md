# HtmlPageSamples 🧪

메인 대시보드([`../index.html`](../index.html))와 연동되거나 독립적으로 실행할 수 있는 **순수 클라이언트 사이드(`file://` 호환) 보조 도구 모음**입니다.

## ✨ 현역 통합 도구 (Active Tools)

| 파일 | 설명 | 연동 모듈 / 특징 |
| :--- | :--- | :--- |
| [PromptEditor.html](PromptEditor.html) | **AI 프롬프트 카드 에디터** (`ProptEditor.html` 정정·고도화) | 스마트 괄호 파싱, 영↔한 양방향 자동 번역, 가중치(`±0.1`) 조절, 다크/라이트 토글, `localStorage` 자동 저장, `index.html` 프롬프트 탭 `🃏 카드 에디터` 팝업(`postMessage`) 양방향 연동 |
| [GeminiPlayground.html](GeminiPlayground.html) | **통합 Gemini API · 이미지 · Veo 영상 생성 플레이그라운드** (`GoogleAIStudioSample` + `ImageGenTester` 통합) | `../Data/gemini.js` + `../Data/gemini_client.js` 연동, `GET /models` **실시간 최신 모델 드롭다운**, 텍스트·비전·Gemini 이미지·Imagen 4·**Veo 영상 생성(T2V/I2V + MP4 다운로드 + 메인 슬라이서 직접 전송)** 통합 지원 |
| [VideoToWave.html](VideoToWave.html) | **MP4 → WAV 오디오 추출기** | 다크 테마, 드래그 앤 드롭, 시작/끝 시간(초) 구간 지정 추출, 내장 오디오 미리듣기 (`index.html` 사운드 탭에서 직접 연결) |

## 📦 백업 보관 폴더 (`_backup/`)

메인 대시보드(`index.html`)에 완전 통합되었거나 위 통합 도구들로 대체된 기존 원본 파일들은 삭제하지 않고 `_backup/` 폴더에 안전하게 보관했습니다.

- `_backup/VideoStateSpriteCreator.html` → `index.html`에 상위 호환 통합
- `_backup/2DSpritePromptAStateManager.html` → `index.html` 프롬프트 매니저 탭에 통합
- `_backup/ImageToPrompte.html` → `index.html` AI 추출 생성기 모달에 통합
- `_backup/GoogleAIStudioSample.html` → `GeminiPlayground.html`로 통합
- `_backup/ImageGenTester.html` → `GeminiPlayground.html`로 통합
- `_backup/ProptEditor.html` → `PromptEditor.html`로 정정 및 고도화
