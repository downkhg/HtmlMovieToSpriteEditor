---
name: 2d-sprite-slicer-and-editor-workflow
description: >-
  Generates and validates v3 2D sprite animation project configurations (.json) and metadata tables (.csv) for character state animations, chroma key filtering, and crop boundaries, then guides the user or browser agent to refine frames and export sprite sheets, single-frame PNGs, and WAV audio in the HTML Movie-to-Sprite Editor.
---

# 2D Sprite Slicer & HTML Editor Workflow Skill

## Overview
This skill enables AI coding agents (Claude Code, Cursor, Antigravity, Copilot, etc.) to design, generate, and update **2D game character sprite configurations** (`schemaVersion: 3` `.json` and `.csv`), and seamlessly hand them off to the **HTML Movie-to-Sprite Visual Editor** (`index.html`) for visual timeline adjustments, chroma key tuning, manual frame curation, single-frame PNG extraction, and one-click engine-agnostic export (PNG Sprite Sheets, WAV Audio, JSON/CSV).

Use this skill when the user wants to:
- Create a new 2D character sprite state specification (Idle, Walk, Run, Attack, Jump, Hit, Die, etc.) with AI video/image generation prompts.
- Generate or modify a project `.json` or `.csv` file compatible with the HTML Sprite Slicer & Editor.
- Launch or use the HTML Editor (`index.html`) to visually edit frame ranges, chroma key tolerances, per-state crop boxes, export single-frame PNGs, or batch-export engine-agnostic 2D sprite assets.

---

## 1. End-to-End Hybrid Workflow (Agent + HTML Editor)

```
[Step 1: AI Agent]
  Generate Character Master Prompt + State Definitions
  Write `{characterId}_project.json` (v3) & `{characterId}_states.csv`
         │
         ▼
[Step 2: HTML Visual Editor (`index.html`)]
  Open `index.html` in Browser → Load Video (.mp4/.webm)
  Click "📂 로드" (Load JSON) with "🔄 스마트 병합 (Smart Merge)"
         │
         ▼
[Step 3: Interactive Visual Refinement]
  • Chroma Key Pipette (🧪) & Auto-AABB Crop (✨)
  • Drag Timeline Start/End Handles or Open "⚙️ 프레임 편집" (Visual Frame Picker)
  • Preview 1:1 Square / 2^n (Po2) Sprite Sheet Packing
         │
         ▼
[Step 4: Game Asset Export]
  Click "📦 전체 ZIP 다운로드 (CSV 포함)" to export:
  • `{characterId}_{state}_spritesheet_{W}_{H}_{count}.png`
  • `{characterId}_{state}_audio.wav`
  • Updated `{characterId}_project.json` & `{characterId}_states.csv`
  (Or click "📸 1프레임 PNG" to export a single configured frame)
```

---

## 2. Generating the Project JSON (`schemaVersion: 3`)

When asked to create or update a character project file for the editor, always generate a valid **Schema v3 JSON** file (typically saved in `Projects/{characterId}_project.json` or the user's working directory).

### Required Root & Backward-Compatible Fields
To ensure full compatibility across the main editor (`index.html`) and standalone sample tools, include both the structured v3 objects (`chromaKey`, `crop`) and flat backward-compatibility fields:

```json
{
  "schemaVersion": 3,
  "characterId": "hero_knight_2d",
  "videoName": "",
  "fps": 30,
  "masterPrompt": "1girl, chibi, solo, pixel art, character sheet, game assets, retro game style, silver armor knight, blue cape, glowing sword, full body shot, clean solid green background #00ff00",
  "prompt": "1girl, chibi, solo, pixel art, character sheet, game assets, retro game style, silver armor knight, blue cape, glowing sword, full body shot, clean solid green background #00ff00",
  "chromaKey": {
    "enabled": true,
    "color": "#008243",
    "tolerance": 40,
    "softEdge": 1.5,
    "cclNoise": 16
  },
  "chromaColor": "#008243",
  "tolerance": 40,
  "softEdge": 1.5,
  "cclNoise": 16,
  "crop": {
    "x": 0.5,
    "y": 0.5,
    "width": 1.0,
    "height": 1.0,
    "size": 1.0
  },
  "audioSpecifications": {
    "bgm": "none",
    "sfx": "per_action"
  },
  "states": [
    {
      "id": 1,
      "name": "idle",
      "startFrame": 0,
      "endFrame": 45,
      "frameSkip": 2,
      "loop": true,
      "action": "standing breathing pose",
      "status": "stable",
      "statePrompt": "standing, idle breathing cycle, looking forward, calm expression",
      "locked": true,
      "customFrames": null,
      "crop": {
        "x": 0.5,
        "y": 0.5,
        "width": 1.0,
        "height": 1.0,
        "size": 1.0
      },
      "frameWidth": 128,
      "frameHeight": 128
    }
  ]
}
```

### Standard Game Animation State Presets
Unless the user specifies custom states, scaffold the following 8 core states with sequential frame ranges (e.g., at `fps: 30`):

| ID | State Name (`name`) | Loop (`loop`) | Default Action (`action`) | Prompt Keywords (`statePrompt`) |
|:--:|:---|:---:|:---|:---|
| 1 | `idle` | `true` | `standing breathing pose` | `standing, idle breathing cycle, looking forward, calm expression` |
| 2 | `walk` | `true` | `walking loop cycle` | `walking animation, horizontal movement, legs alternating` |
| 3 | `run` | `true` | `running sprint cycle` | `running fast, dynamic dash, forward momentum, hair blowing` |
| 4 | `jump` | `false` | `mid-air jump pose` | `jumping up, airborne, rising momentum, knees bent` |
| 5 | `attack` | `false` | `melee strike motion` | `swinging weapon, striking pose, slash effect, dynamic action stance` |
| 6 | `range_attack` | `false` | `ranged projectile cast` | `firing projectile, aiming forward, energy blast, recoil pose` |
| 7 | `hurt` | `false` | `taking damage recoil` | `hit reaction, flinching back, pained expression, defensive posture` |
| 8 | `die` | `false` | `defeated collapse motion` | `falling down, defeated pose, collapsing to ground, eyes closed` |

> **State Name Normalization Rule**: Always use lowercase snake_case (`range_attack`, `die`, `hurt`). The HTML Editor automatically maps aliases like `"range attack"` ↔ `"range_attack"`, `"defeated"` / `"death"` ↔ `"die"`, and `"hit"` / `"damage"` ↔ `"hurt"`.

### Field Rules for `states[]`
- `startFrame` / `endFrame`: 0-based inclusive frame indices (`timeInSeconds = frameIndex / fps`). Ensure `endFrame > startFrame`.
- `frameSkip`: Integer `>= 1` (`1` = every frame, `2` = every 2nd frame).
- `customFrames`: Set to `null` by default so the editor uses `startFrame..endFrame` with `frameSkip`. If the user already picked specific frames in the HTML Editor, preserve their sorted integer array (e.g., `[0, 2, 5, 8, 12]`).
- `crop`: Normalized `0.0` to `1.0` coordinates (`x`, `y` center anchor; `width`, `height` ratio of source video).
- `frameWidth` / `frameHeight`: Target pixel dimensions per sprite cell (typically `64`, `128`, `256`, or `512`).

---

## 3. Generating or Syncing the Metadata CSV (`.csv`)

The HTML Editor also imports/exports per-state crop and resolution tables via CSV (`{characterId}_states.csv`). When asked to generate a CSV alongside the JSON, use this exact header format:

```csv
id,status,offset_x,offset_y,width_rate,height_rate,width,height,frame count
1,idle,0.5,0.5,1,1,128,128,26
2,walk,0.5,0.5,1,1,128,128,14
3,run,0.5,0.5,1,1,128,128,17
4,jump,0.5,0.5,1,1,128,128,14
```

- `status`: Must match `state.name` in the JSON.
- `offset_x`, `offset_y`: Normalized crop center (`0.0` to `1.0`).
- `width_rate`, `height_rate`: Normalized crop width/height (`0.05` to `1.0`).
- `width`, `height`: Output frame pixel width and height (`frameWidth`, `frameHeight`).
- `frame count`: Number of exported frames (`customFrames.length` if present, else `Math.floor((endFrame - startFrame) / frameSkip) + 1`).

---

## 4. Editing Generated Files in the HTML Editor (`index.html`)

After generating or modifying the `.json` or `.csv` file, **always instruct the user (or drive the browser agent)** to open and refine the file in the HTML Editor:

### Step-by-Step HTML Editor Guide for the User / Browser Agent

1. **Open the HTML Editor**:
   - Open `index.html` directly in a web browser (`file://` protocol works out-of-the-box without a local web server).
2. **Choose the Merge Mode & Load the Generated File**:
   - In the top header bar, select the load mode from `#jsonLoadModeSelect`:
     - **🔄 스마트 병합 (`smart`)** *(Recommended)*: Updates prompts, state metadata, or new states while preserving existing manual frame selections (`customFrames`) and fine-tuned crops.
     - **📂 전체 교체 (`replace`)**: Replaces the entire workspace with the newly generated JSON.
     - **🤖 프롬프트만 갱신 (`promptOnly`)**: Updates only `masterPrompt`, `statePrompt`, and `action` descriptions without touching timeline frames or crops.
     - **✂️ 슬라이싱만 갱신 (`slicerOnly`)**: Updates only frame ranges, chroma key, and crop coordinates.
   - Click **📂 로드** (`#projectFileInput`) and select the generated `{characterId}_project.json` file (or click **📊 CSV 로드** for `.csv` files).
3. **Load Source Video & Tune Chroma Key / Crop (Left Panel)**:
   - Click **📂 파일 열기** (`#videoFileInput`) to load the character animation video (`.mp4`, `.webm`).
   - Under **🎨 크로마키**, click **🧪 스포이트** (`#pipetteBtn`) to sample the background color from the video canvas and adjust **Tolerance** (`#chromaTolerance`) and **Soft Edge** (`#chromaSoftEdge`).
   - Switch to **✂️ 크롭** and click **✨ 크로마키 자동 최소영역 크롭** (`autoDetectChromaCrop(true)`) to automatically compute the tightest AABB bounding box around the character across all frames.
4. **Refine Timeline & Manual Frames (Center Panel)**:
   - Click any state card in **📋 상태별 스토리보드 목록** (`#storyboardContainer`).
   - Drag the blue (**S**) and red (**E**) handles on the bottom timeline track (`#timelineTrack`) to adjust `startFrame` and `endFrame`.
   - Click **⚙️ 프레임 편집** (`openManualFrameVisualEditor()`) to open the visual frame grid modal, toggle individual frames on/off (`customFrames`), preview the loop in real time, and click **💾 변경 사항 저장 및 적용**.
5. **Optimize Texture Layout & Export All Assets (Right Panel)**:
   - Under **📐 시트**, check **1:1 정사각** (`#autoFitSquare1to1`) or **2^n (Po2)** (`#autoFitPo2`), or click **🪄 1:1 최적 추천** (`recommendOptimalPo2()`) to automatically calculate the optimal `Cols × Rows` grid and power-of-two texture size.
   - Switch to **📦 내보내기** and click **📦 전체 ZIP 다운로드 (CSV 포함)** (`downloadAllResourcesZip()`) to export all PNG sprite sheets, WAV audio slices, and the updated `.json` / `.csv` files in a single archive, or use **📸 1프레임 PNG** (`exportSingleFrameFromInput()`) to export a single specific frame with the active crop, chroma key, and resolution settings.
   - Or click **💾 저장** (`saveProjectJSON()`) in the header to save the modified `.json` back to the `Projects/` folder.
