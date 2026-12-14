/**
 * 프롬프터: downkhg@gmail.com
 * 모델: gemini
 * 에이전트: Antigravity
 * 마지막수정사항: Files API 다운로드 시 ?alt=media 누락(HTTP 400 INVALID_ARGUMENT) 수정 및 :download URI 파싱 보정
 */
/* Data/gemini_client.js */
(function (global) {
    'use strict';

    const STORAGE_KEYS = {
        apiKey: 'ag_gemini_api_key',
        apiVersion: 'ag_gemini_api_version',
        modelsCache: 'ag_gemini_models_cache_v2',
        preferredModels: 'ag_gemini_preferred_models_v1'
    };

    const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

    const DEFAULT_MODELS = {
        text: 'gemini-2.5-flash',
        vision: 'gemini-2.5-flash',
        image: 'gemini-2.5-flash-image',
        imagen: 'imagen-4.0-generate-001',
        video: 'gemini-omni-1.2-flash'
    };

    const FALLBACK_CATALOG = {
        text: [
            { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash (범용 고속)' },
            { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro (고성능 추론)' },
            { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (경량)' }
        ],
        image: [
            { id: 'gemini-2.5-flash-image', label: 'gemini-2.5-flash-image (Gemini 네이티브 이미지)' },
            { id: 'imagen-4.0-generate-001', label: 'imagen-4.0-generate-001 (Imagen 4 표준)' },
            { id: 'imagen-4.0-fast-generate-001', label: 'imagen-4.0-fast-generate-001 (Imagen 4 고속)' }
        ],
        video: [
            { id: 'gemini-omni-1.2-flash', label: 'gemini-omni-1.2-flash (Omni 최신 영상·오디오 · Interactions API)' },
            { id: 'veo-2.0-generate-001', label: 'veo-2.0-generate-001 (Veo 2 영상 생성)' },
            { id: 'veo-3.0-generate-preview', label: 'veo-3.0-generate-preview (Veo 3 프리뷰)' },
            { id: 'veo-3.0-fast-generate-preview', label: 'veo-3.0-fast-generate-preview (Veo 3 고속)' }
        ]
    };

    function isPlaceholderKey(key) {
        if (!key || typeof key !== 'string') return true;
        const t = key.trim();
        return !t || t === 'You are AI Studio Key' || t === 'YOUR_API_KEY';
    }

    function safeJsonParse(str, fallback) {
        try {
            return str ? JSON.parse(str) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function getPreferredModels() {
        return safeJsonParse(localStorage.getItem(STORAGE_KEYS.preferredModels), {});
    }

    function savePreferredModel(role, modelId) {
        if (!role || !modelId) return;
        const prefs = getPreferredModels();
        prefs[role] = modelId.trim();
        try {
            localStorage.setItem(STORAGE_KEYS.preferredModels, JSON.stringify(prefs));
        } catch (e) {}
    }

    function getConfig() {
        const cfg = global.geminiConfig || {};
        const prefs = getPreferredModels();
        const savedKey = localStorage.getItem(STORAGE_KEYS.apiKey)
            || localStorage.getItem('ag_extractor_apikey')
            || '';
        const cfgKey = isPlaceholderKey(cfg.apiKey) ? '' : cfg.apiKey.trim();
        const apiKey = savedKey || cfgKey || '';

        const apiVersion = localStorage.getItem(STORAGE_KEYS.apiVersion)
            || cfg.apiVersion
            || 'v1beta';

        const legacyModel = (cfg.modelName && typeof cfg.modelName === 'string') ? cfg.modelName.trim() : '';
        const cfgModels = (cfg.models && typeof cfg.models === 'object') ? cfg.models : {};

        return {
            apiKey,
            apiVersion,
            thinkingLevel: cfg.thinkingLevel || 'low',
            modelName: prefs.text || cfgModels.text || legacyModel || DEFAULT_MODELS.text,
            models: {
                text: prefs.text || cfgModels.text || legacyModel || DEFAULT_MODELS.text,
                vision: prefs.vision || cfgModels.vision || legacyModel || DEFAULT_MODELS.vision,
                image: prefs.image || cfgModels.image || DEFAULT_MODELS.image,
                imagen: prefs.imagen || cfgModels.imagen || DEFAULT_MODELS.imagen,
                video: prefs.video || cfgModels.video || DEFAULT_MODELS.video
            }
        };
    }

    function saveApiKey(apiKey) {
        try {
            if (apiKey && apiKey.trim()) {
                localStorage.setItem(STORAGE_KEYS.apiKey, apiKey.trim());
            }
        } catch (e) {}
    }

    function saveApiVersion(apiVersion) {
        try {
            if (apiVersion && apiVersion.trim()) {
                localStorage.setItem(STORAGE_KEYS.apiVersion, apiVersion.trim());
            }
        } catch (e) {}
    }

    function normalizeModelId(name) {
        return String(name || '').replace(/^models\//, '').trim();
    }

    function classifyModels(rawModels) {
        const text = [];
        const image = [];
        const video = [];
        const all = [];

        (rawModels || []).forEach(m => {
            const id = normalizeModelId(m.name);
            if (!id) return;
            const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
            const displayName = m.displayName || id;
            const item = {
                id,
                label: displayName !== id ? `${id} (${displayName})` : id,
                methods,
                description: m.description || ''
            };

            const isGenContent = methods.includes('generateContent');
            const isPredict = methods.includes('predict');
            const isPredictLong = methods.includes('predictLongRunning');
            const lower = id.toLowerCase();
            const isOmni = lower.includes('gemini-omni');

            if (!isGenContent && !isPredict && !isPredictLong && !isOmni) return;
            if (lower.includes('embedding') || lower.includes('aqa') || lower.includes('tts')) return;

            all.push(item);

            const looksLikeVideo = lower.includes('veo') || isOmni || isPredictLong;
            const looksLikeImage = !looksLikeVideo && (lower.includes('imagen') || lower.includes('-image') || lower.includes('image-generation'));

            if (looksLikeVideo) {
                video.push(item);
            } else if (looksLikeImage || isPredict) {
                image.push(item);
            }
            if (isGenContent && !lower.startsWith('imagen-') && (!looksLikeVideo || isOmni)) {
                text.push(item);
            }
        });

        // Sort newer versions first (descending lexicographical on version numbers)
        const sorter = (a, b) => b.id.localeCompare(a.id, undefined, { numeric: true });
        text.sort(sorter);
        image.sort(sorter);
        video.sort(sorter);
        all.sort(sorter);

        // Ensure gemini-omni-1.2-flash (Interactions API video model) is selectable even if models.list omits it
        if (!video.some(v => v.id.toLowerCase().includes('gemini-omni'))) {
            video.unshift({
                id: 'gemini-omni-1.2-flash',
                label: 'gemini-omni-1.2-flash (Omni 최신 영상·오디오 · Interactions API)',
                methods: ['interactions'],
                description: 'Interactions API (/v1beta/interactions) 기반 최신 멀티모달 영상·오디오 생성 모델'
            });
        }

        return {
            text: text.length ? text : FALLBACK_CATALOG.text,
            image: image.length ? image : FALLBACK_CATALOG.image,
            video: video.length ? video : FALLBACK_CATALOG.video,
            all
        };
    }

    function getCachedModels(apiVersion) {
        const cache = safeJsonParse(localStorage.getItem(STORAGE_KEYS.modelsCache), null);
        if (!cache || !cache.fetchedAt || !cache.catalog) return null;
        if (apiVersion && cache.apiVersion !== apiVersion) return null;
        if (Date.now() - cache.fetchedAt > CACHE_TTL_MS) return null;
        return cache.catalog;
    }

    async function fetchModels(apiKey, apiVersion = 'v1beta', forceRefresh = false) {
        const cfg = getConfig();
        const key = (apiKey || cfg.apiKey || '').trim();
        const ver = (apiVersion || cfg.apiVersion || 'v1beta').trim();

        if (!forceRefresh) {
            const cached = getCachedModels(ver);
            if (cached) return { catalog: cached, fromCache: true };
        }

        if (!key) {
            return {
                catalog: {
                    text: FALLBACK_CATALOG.text,
                    image: FALLBACK_CATALOG.image,
                    video: FALLBACK_CATALOG.video,
                    all: [...FALLBACK_CATALOG.text, ...FALLBACK_CATALOG.image, ...FALLBACK_CATALOG.video]
                },
                fromCache: false,
                fallback: true
            };
        }

        const url = `https://generativelanguage.googleapis.com/${ver}/models?pageSize=200&key=${encodeURIComponent(key)}`;
        const res = await fetch(url);
        const data = await res.json();
        if (!res.ok) {
            throw new Error(data?.error?.message || `모델 목록 조회 실패 (HTTP ${res.status})`);
        }

        const catalog = classifyModels(data.models || []);
        try {
            localStorage.setItem(STORAGE_KEYS.modelsCache, JSON.stringify({
                apiVersion: ver,
                fetchedAt: Date.now(),
                catalog
            }));
        } catch (e) {}

        return { catalog, fromCache: false };
    }

    function populateDatalist(datalistEl, models, fallbackRole = 'text') {
        if (!datalistEl) return;
        const list = (Array.isArray(models) && models.length > 0)
            ? models
            : (FALLBACK_CATALOG[fallbackRole] || FALLBACK_CATALOG.text);

        datalistEl.innerHTML = '';
        const seen = new Set();
        list.forEach(item => {
            const id = typeof item === 'string' ? item : item.id;
            const label = typeof item === 'string' ? item : (item.label || item.id);
            if (!id || seen.has(id)) return;
            seen.add(id);
            const opt = document.createElement('option');
            opt.value = id;
            opt.label = label;
            datalistEl.appendChild(opt);
        });
    }

    function populateSelect(selectEl, models, currentValue = '', fallbackRole = 'text') {
        if (!selectEl) return;
        const list = (Array.isArray(models) && models.length > 0)
            ? models
            : (FALLBACK_CATALOG[fallbackRole] || FALLBACK_CATALOG.text);

        const cur = String(currentValue || '').trim();
        selectEl.innerHTML = '';
        const seen = new Set();

        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = `-- 모델 선택 (총 ${list.length}개) --`;
        selectEl.appendChild(placeholder);

        list.forEach(item => {
            const id = typeof item === 'string' ? item : item.id;
            const label = typeof item === 'string' ? item : (item.label || item.id);
            if (!id || seen.has(id)) return;
            seen.add(id);
            const opt = document.createElement('option');
            opt.value = id;
            opt.textContent = label;
            selectEl.appendChild(opt);
        });

        if (cur && seen.has(cur)) {
            selectEl.value = cur;
        } else if (cur) {
            const customOpt = document.createElement('option');
            customOpt.value = cur;
            customOpt.textContent = `${cur} (현재 입력값)`;
            selectEl.insertBefore(customOpt, selectEl.children[1] || null);
            selectEl.value = cur;
        } else if (list.length > 0) {
            const firstId = typeof list[0] === 'string' ? list[0] : list[0].id;
            selectEl.value = firstId;
        }
    }

    function isImagenModel(modelName) {
        return String(modelName || '').trim().toLowerCase().startsWith('imagen-');
    }

    function isImageGenModel(modelName) {
        const lower = String(modelName || '').trim().toLowerCase();
        return lower.startsWith('imagen-') || lower.includes('-image') || lower.includes('image-generation');
    }

    function isOmniVideoModel(modelName) {
        return String(modelName || '').trim().toLowerCase().includes('gemini-omni');
    }

    function base64ToBlob(base64, mimeType = 'video/mp4') {
        const binary = atob(base64);
        const len = binary.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return new Blob([bytes], { type: mimeType });
    }

    function extractOmniVideoOutputs(data) {
        const items = [];
        const pushIfVideo = (node) => {
            if (!node || typeof node !== 'object') return;
            const mime = node.mime_type || node.mimeType || '';
            if (node.type === 'video' || mime.startsWith('video/')) {
                if (node.data || node.uri) {
                    items.push({
                        data: node.data || null,
                        uri: node.uri || null,
                        mimeType: mime || 'video/mp4'
                    });
                }
            }
        };
        if (data?.output_video) {
            items.push({
                data: data.output_video.data || null,
                uri: data.output_video.uri || null,
                mimeType: data.output_video.mime_type || data.output_video.mimeType || 'video/mp4'
            });
        }
        if (Array.isArray(data?.outputs)) {
            data.outputs.forEach(pushIfVideo);
        }
        if (Array.isArray(data?.steps)) {
            data.steps.forEach(step => {
                if (Array.isArray(step?.content)) step.content.forEach(pushIfVideo);
            });
        }
        return items;
    }

    function ensureDownloadUrlParams(rawUrl, apiKey) {
        let url = String(rawUrl || '').trim();
        if (!url) return '';
        try {
            const u = new URL(url);
            if (u.pathname.includes(':download') && !u.searchParams.has('alt')) {
                u.searchParams.set('alt', 'media');
            }
            if (apiKey && !u.searchParams.has('key')) {
                u.searchParams.set('key', apiKey);
            }
            return u.toString();
        } catch (e) {
            if (url.includes(':download') && !/[?&]alt=/.test(url)) {
                url += (url.includes('?') ? '&' : '?') + 'alt=media';
            }
            if (apiKey && !/[?&]key=/.test(url)) {
                url += (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(apiKey);
            }
            return url;
        }
    }

    async function waitForFileActive({ apiKey, fileUri, intervalMs = 4000, maxAttempts = 60, onProgress, shouldAbort }) {
        const match = String(fileUri || '').match(/(files\/[^/?#:]+)/);
        if (!match) return ensureDownloadUrlParams(fileUri, '');
        const fileName = match[1];
        const fallbackDownload = `https://generativelanguage.googleapis.com/v1beta/${fileName}:download?alt=media`;
        const infoUrl = `https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${encodeURIComponent(apiKey)}`;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            if (shouldAbort && shouldAbort()) {
                throw new Error('사용자에 의해 파일 처리 대기가 취소되었습니다.');
            }
            const res = await fetch(infoUrl);
            if (!res.ok) break; // Proceed to direct download attempt if files.get isn't applicable
            const info = await res.json();
            const state = info?.state?.name || info?.state || '';
            if (state === 'ACTIVE' || !state) {
                return ensureDownloadUrlParams(info.downloadUri || fallbackDownload, '');
            }
            if (state === 'FAILED') {
                throw new Error(info?.error?.message || '생성된 영상 파일 처리에 실패했습니다.');
            }
            if (onProgress) onProgress({ stage: 'file', attempt, state });
            await new Promise(resolve => setTimeout(resolve, intervalMs));
        }
        return fallbackDownload;
    }

    async function generateOmniVideo({ apiKey, modelName = 'gemini-omni-1.2-flash', prompt, imageBase64, imageMimeType, aspectRatio = '16:9', resolution = '720p', durationSeconds = 5, intervalMs = 5000, maxAttempts = 120, onProgress, shouldAbort }) {
        const cfg = getConfig();
        const key = (apiKey || cfg.apiKey || '').trim();
        const model = normalizeModelId(modelName || 'gemini-omni-1.2-flash');

        if (!key) throw new Error('Gemini API 키가 입력되지 않았습니다.');
        if (!prompt || !prompt.trim()) throw new Error('영상 생성 프롬프트를 입력해주세요.');

        const input = (imageBase64 && imageMimeType)
            ? [
                { type: 'image', mime_type: imageMimeType, data: imageBase64 },
                { type: 'text', text: prompt.trim() }
            ]
            : prompt.trim();

        const responseFormat = {
            type: 'video',
            aspect_ratio: aspectRatio || '16:9',
            duration: `${Number(durationSeconds) || 5}s`,
            delivery: 'uri'
        };
        if (resolution) responseFormat.resolution = resolution;

        const endpoint = 'https://generativelanguage.googleapis.com/v1beta/interactions';
        const startedAt = Date.now();
        if (onProgress) onProgress({ stage: 'request', attempt: 1, elapsedSec: 0 });

        const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': key
            },
            body: JSON.stringify({
                model,
                input,
                response_format: responseFormat
            })
        });

        let data = await res.json();
        if (!res.ok) {
            const err = new Error(data?.error?.message || `Omni Interactions 요청 실패 (HTTP ${res.status})`);
            err.status = res.status;
            err.raw = data;
            throw err;
        }

        // Poll interaction if asynchronous (in_progress / queued / running)
        const pendingStatuses = new Set(['in_progress', 'queued', 'running', 'pending']);
        let attempt = 1;
        while (data?.id && pendingStatuses.has(String(data?.status || '').toLowerCase()) && attempt <= maxAttempts) {
            if (shouldAbort && shouldAbort()) {
                throw new Error('사용자에 의해 영상 생성 대기가 취소되었습니다.');
            }
            const elapsedSec = Math.round((Date.now() - startedAt) / 1000);
            if (onProgress) onProgress({ stage: 'poll', attempt, elapsedSec, interactionId: data.id, status: data.status });
            await new Promise(resolve => setTimeout(resolve, intervalMs));

            const pollRes = await fetch(`${endpoint}/${encodeURIComponent(data.id)}`, {
                headers: { 'x-goog-api-key': key }
            });
            data = await pollRes.json();
            if (!pollRes.ok) {
                const err = new Error(data?.error?.message || `Interaction 상태 조회 실패 (HTTP ${pollRes.status})`);
                err.status = pollRes.status;
                err.raw = data;
                throw err;
            }
            attempt++;
        }

        if (String(data?.status || '').toLowerCase() === 'failed') {
            const err = new Error(data?.error?.message || 'Omni 영상 생성이 실패했습니다.');
            err.raw = data;
            throw err;
        }

        const videoOutputs = extractOmniVideoOutputs(data);
        const blobs = [];
        const videoUris = [];

        for (const item of videoOutputs) {
            if (item.data) {
                blobs.push(base64ToBlob(item.data, item.mimeType));
            } else if (item.uri) {
                videoUris.push(item.uri);
                const downloadUrl = await waitForFileActive({
                    apiKey: key,
                    fileUri: item.uri,
                    onProgress,
                    shouldAbort
                });
                const blob = await downloadVideoBlob({ apiKey: key, videoUri: downloadUrl });
                blobs.push(blob);
            }
        }

        return { data, blobs, videoUris };
    }

    async function callGenerateContent({ apiKey, apiVersion, modelName, payload, retryWithoutThinking = true }) {
        const cfg = getConfig();
        const key = (apiKey || cfg.apiKey || '').trim();
        const ver = (apiVersion || cfg.apiVersion || 'v1beta').trim();
        const model = normalizeModelId(modelName || cfg.models.text);

        if (!key) throw new Error('Gemini API 키가 입력되지 않았습니다.');
        if (!model) throw new Error('모델명이 지정되지 않았습니다.');

        const endpoint = `https://generativelanguage.googleapis.com/${ver}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;

        const doFetch = async (bodyObj) => {
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bodyObj)
            });
            const data = await res.json();
            return { res, data };
        };

        let { res, data } = await doFetch(payload);

        // Auto-fallback if newer/older model rejects thinkingConfig
        if (!res.ok && retryWithoutThinking && res.status === 400 && payload?.generationConfig?.thinkingConfig) {
            const errMsg = String(data?.error?.message || '').toLowerCase();
            if (errMsg.includes('thinking') || errMsg.includes('unknown name')) {
                const cloned = JSON.parse(JSON.stringify(payload));
                delete cloned.generationConfig.thinkingConfig;
                ({ res, data } = await doFetch(cloned));
            }
        }

        if (!res.ok) {
            const msg = data?.error?.message || `HTTP ${res.status} 오류`;
            const err = new Error(msg);
            err.status = res.status;
            err.raw = data;
            throw err;
        }

        return data;
    }

    async function callPredict({ apiKey, apiVersion, modelName, payload }) {
        const cfg = getConfig();
        const key = (apiKey || cfg.apiKey || '').trim();
        const ver = (apiVersion || cfg.apiVersion || 'v1beta').trim();
        const model = normalizeModelId(modelName || cfg.models.imagen);

        if (!key) throw new Error('Gemini API 키가 입력되지 않았습니다.');

        const endpoint = `https://generativelanguage.googleapis.com/${ver}/models/${encodeURIComponent(model)}:predict?key=${encodeURIComponent(key)}`;
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) {
            const err = new Error(data?.error?.message || `HTTP ${res.status} 오류`);
            err.status = res.status;
            err.raw = data;
            throw err;
        }
        return data;
    }

    async function startVideoGeneration({ apiKey, apiVersion, modelName, prompt, imageBase64, imageMimeType, aspectRatio = '16:9', resolution = '', durationSeconds = 5, personGeneration = 'allow_adult' }) {
        const cfg = getConfig();
        const key = (apiKey || cfg.apiKey || '').trim();
        const ver = (apiVersion || cfg.apiVersion || 'v1beta').trim();
        const model = normalizeModelId(modelName || cfg.models.video);

        if (!key) throw new Error('Gemini API 키가 입력되지 않았습니다.');
        if (!prompt || !prompt.trim()) throw new Error('영상 생성 프롬프트를 입력해주세요.');

        const instance = { prompt: prompt.trim() };
        if (imageBase64 && imageMimeType) {
            instance.image = {
                bytesBase64Encoded: imageBase64,
                mimeType: imageMimeType
            };
        }

        const parameters = { aspectRatio };
        if (resolution) parameters.resolution = resolution;
        if (durationSeconds) parameters.durationSeconds = Number(durationSeconds);
        if (personGeneration) parameters.personGeneration = personGeneration;

        const endpoint = `https://generativelanguage.googleapis.com/${ver}/models/${encodeURIComponent(model)}:predictLongRunning?key=${encodeURIComponent(key)}`;
        const doPost = async (paramsObj) => {
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ instances: [instance], parameters: paramsObj })
            });
            const data = await res.json();
            return { res, data };
        };

        let { res, data } = await doPost(parameters);
        // Fallback if specific optional parameter is rejected by a Veo version
        if (!res.ok && res.status === 400) {
            const msg = String(data?.error?.message || '').toLowerCase();
            if (msg.includes('resolution') || msg.includes('duration') || msg.includes('persongeneration') || msg.includes('unknown')) {
                const fallbackParams = { aspectRatio };
                if (resolution && !msg.includes('resolution')) fallbackParams.resolution = resolution;
                ({ res, data } = await doPost(fallbackParams));
            }
        }

        if (!res.ok) {
            const err = new Error(data?.error?.message || `영상 생성 요청 실패 (HTTP ${res.status})`);
            err.status = res.status;
            err.raw = data;
            throw err;
        }

        return data; // { name: "models/.../operations/..." }
    }

    async function pollVideoOperation({ apiKey, apiVersion, operationName, intervalMs = 5000, maxAttempts = 120, onProgress, shouldAbort }) {
        const cfg = getConfig();
        const key = (apiKey || cfg.apiKey || '').trim();
        const ver = (apiVersion || cfg.apiVersion || 'v1beta').trim();
        const opPath = String(operationName || '').replace(/^\/+/, '');
        if (!opPath) throw new Error('유효한 operation 이름이 없습니다.');

        const url = `https://generativelanguage.googleapis.com/${ver}/${opPath}?key=${encodeURIComponent(key)}`;
        const startedAt = Date.now();

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            if (shouldAbort && shouldAbort()) {
                throw new Error('사용자에 의해 영상 생성 대기가 취소되었습니다.');
            }
            const elapsedSec = Math.round((Date.now() - startedAt) / 1000);
            if (onProgress) onProgress({ attempt, elapsedSec });

            const res = await fetch(url);
            const data = await res.json();
            if (!res.ok) {
                const err = new Error(data?.error?.message || `상태 조회 실패 (HTTP ${res.status})`);
                err.raw = data;
                throw err;
            }

            if (data.done) {
                if (data.error) {
                    const err = new Error(data.error.message || '영상 생성 중 오류가 발생했습니다.');
                    err.raw = data;
                    throw err;
                }
                const samples = data?.response?.generateVideoResponse?.generatedSamples
                    || data?.response?.generatedVideos
                    || [];
                const uris = samples
                    .map(s => s?.video?.uri || s?.uri)
                    .filter(Boolean);
                return { data, videoUris: uris };
            }

            await new Promise(resolve => setTimeout(resolve, intervalMs));
        }

        throw new Error('영상 생성 대기 시간이 초과되었습니다.');
    }

    async function downloadVideoBlob({ apiKey, videoUri }) {
        const cfg = getConfig();
        const key = (apiKey || cfg.apiKey || '').trim();
        if (!videoUri) throw new Error('영상 URI가 없습니다.');
        const url = ensureDownloadUrlParams(videoUri, key);
        const res = await fetch(url);
        if (!res.ok) {
            let errBody = null;
            try { errBody = await res.json(); } catch (e) {}
            const err = new Error(errBody?.error?.message || `영상 다운로드 실패 (HTTP ${res.status})`);
            err.status = res.status;
            err.raw = errBody;
            throw err;
        }
        return await res.blob();
    }

    function extractUsageSummary(data) {
        const u = data?.usageMetadata || {};
        return {
            promptTokens: u.promptTokenCount ?? 0,
            outputTokens: u.candidatesTokenCount ?? 0,
            thoughtsTokens: u.thoughtsTokenCount ?? 0,
            cachedTokens: u.cachedContentTokenCount ?? 0,
            totalTokens: u.totalTokenCount ?? 0,
            modelVersion: data?.modelVersion || ''
        };
    }

    global.GeminiClient = {
        DEFAULT_MODELS,
        FALLBACK_CATALOG,
        getConfig,
        saveApiKey,
        saveApiVersion,
        savePreferredModel,
        fetchModels,
        getCachedModels,
        populateDatalist,
        populateSelect,
        isImagenModel,
        isImageGenModel,
        isOmniVideoModel,
        callGenerateContent,
        callPredict,
        startVideoGeneration,
        pollVideoOperation,
        generateOmniVideo,
        downloadVideoBlob,
        extractUsageSummary
    };
})(window);
