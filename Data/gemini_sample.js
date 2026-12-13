/**
 * 프롬프터: downkhg@gmail.com
 * 모델: gemini
 * 에이전트: Antigravity
 * 마지막수정사항: 역할별 기본 모델 구조(models.text/vision/image/imagen) 및 Data/gemini_client.js 연동 샘플로 갱신
 */
/* Data/gemini_sample.js -> Data/gemini.js로 복사 후 API 키를 입력해 사용하세요. */

// Google Gemini API 구성 기본값 설정
// 웹서비스로 배포(호스팅) 시 이 파일에 입력된 API 키는 외부로 노출되므로 보안에 주의하십시오.
window.geminiConfig = {
  apiKey: 'You are AI Studio Key',
  apiVersion: 'v1beta',
  thinkingLevel: 'low',
  // 하위 호환용 기본 모델명
  modelName: 'gemini-2.5-flash',
  // 역할별 기본 모델 (Data/gemini_client.js와 함께 전체 페이지에 자동 반영)
  models: {
    text: 'gemini-2.5-flash',
    vision: 'gemini-2.5-flash',
    image: 'gemini-2.5-flash-image',
    imagen: 'imagen-4.0-generate-001'
  }
};
