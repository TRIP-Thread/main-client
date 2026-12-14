# TRIP Thread · Frontend

## 로컬 실행

Node.js 22.22.2 이상인 22.x와 npm을 사용합니다.

```bash
npm ci
cp -n .env.example .env.local
npm run dev
```

`http://localhost:5173`에서 앱을 엽니다. 로컬 백엔드의 기본 주소는 `http://localhost:8080/api/v1`입니다. 첫 화면의 **백엔드 연결 확인** 버튼으로 API 연결을 확인할 수 있습니다. 배포 시 API가 다른 주소에서 제공되면 빌드 환경에 `VITE_API_BASE_URL`을 지정합니다. 기본 배포 경로는 같은 호스트의 `/api/v1`입니다.

## 화면과 폴더 구조

- 공통 글꼴은 Pretendard Variable을 사용합니다. 화면은 전체 뷰포트 높이와 최대 콘텐츠 폭 `75rem`을 기준으로 하며, 좌우 여백은 모바일 `16px`, `640px` 이상 `24px`, `1024px` 이상 `32px`입니다. 실제 폭과 여백은 기준 글자 크기 `16px`에서 계산한 값입니다.
- 화면은 `src/views/{도메인}/`, 재사용 UI는 `src/components/{도메인}/`, REST 요청은 `src/api/{도메인}.js`에 둡니다. 여러 도메인이 함께 쓰는 UI는 `src/components/common/`에 둡니다.
- 로그인·회원가입·비밀번호 재설정은 `auth`, 프로필은 `user`, AI 추천 일정은 `ai`, 공동 일정은 `plan`을 사용합니다. 여행방·초대·채팅은 `trip`, `invitation`, `chat`으로 구분합니다.
- 재사용 로직은 `composables/`, 공통 레이아웃은 `layouts/`, 공유 상태는 `stores/`, 순수 유틸리티는 `utils/`에 둡니다.

## PR 검증

```bash
npm run lint
npm run format:check
npm run build
```

[프론트엔드 개발 컨벤션](https://github.com/TRIP-Thread/docs/blob/main/conventions/frontend-convention.md) · [프로젝트 폴더 및 패키지 구조](https://github.com/TRIP-Thread/docs/blob/main/conventions/project-structure.md)
