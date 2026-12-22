# TRIP Thread · Frontend

## 로컬 실행

Node.js 22.22.2 이상인 22.x와 npm을 사용합니다.

```bash
npm ci
cp -n .env.example .env.local
npm run dev
```

`http://localhost:5173`에서 앱을 엽니다. 로컬 백엔드의 기본 주소는 `http://localhost:8080/api/v1`입니다. 개발 환경의 `/dev/health` 화면에서 **백엔드 연결 확인** 버튼으로 API 연결을 확인할 수 있습니다. 배포 시 API가 다른 주소에서 제공되면 빌드 환경에 `VITE_API_BASE_URL`을 지정합니다. 기본 배포 경로는 같은 호스트의 `/api/v1`입니다.

## 화면과 폴더 구조

- 공통 글꼴은 Pretendard Variable을 사용합니다. 화면은 전체 뷰포트 높이와 최대 콘텐츠 폭 `75rem`을 기준으로 하며, 좌우 여백은 모바일 `16px`, `640px` 이상 `24px`, `1024px` 이상 `32px`입니다. 실제 폭과 여백은 기준 글자 크기 `16px`에서 계산한 값입니다.
- 화면은 `src/views/{도메인}/`, 재사용 UI는 `src/components/{도메인}/`, REST 요청은 `src/api/{도메인}.js`에 둡니다. 여러 도메인이 함께 쓰는 UI는 `src/components/common/`에 둡니다.
- 로그인·회원가입·비밀번호 재설정은 `auth`, 프로필은 `user`, AI 추천 일정은 `ai`, 공동 일정은 `plan`을 사용합니다. 여행방·초대·채팅은 `trip`, `invitation`, `chat`으로 구분합니다.
- 재사용 로직은 `composables/`, 공통 레이아웃은 `layouts/`, 공유 상태는 `stores/`, 순수 유틸리티는 `utils/`에 둡니다.

## 공통 레이아웃 사용

`TRIP_THREAD_Figma_Builder_v5`의 청록색 테마와 반응형 내비게이션을 참고했습니다. 기능과 우선순위는 최신 요구사항 및 `AGENTS.md`를 따릅니다.

- `src/assets/main.css`: 디자인 토큰의 단일 정의 위치입니다. `bg-brand`, `text-ink`, `text-muted`, `rounded-control`, `rounded-card`, `text-title`, `text-heading`, `text-body`, `text-caption` 등을 사용할 수 있습니다. 간격은 Tailwind의 기본 4px 배수를 활용합니다.
- `MainLayout`: 공통 헤더와 본문 영역, 내비게이션을 배치합니다. 모바일·태블릿에서는 하단 탭, `1024px` 이상에서는 좌측 메뉴를 표시합니다. 콘텐츠 최대 폭은 기존 `75rem`, 본문 좌우 여백은 `16/24/32px`입니다.
- 노치가 있는 기기에서는 공통 레이아웃 부모에 좌우 안전 영역을 추가하고 기존 본문 여백을 유지합니다. 고정 위치의 본문 건너뛰기 링크에도 상단·좌측 안전 영역을 반영합니다. 보조 글자색은 흰색·캔버스·연한 청록 배경에서 일반 텍스트 대비 4.5:1 이상을 확보하도록 `#607072`를 사용합니다.
- `AppHeader`: `title`, `showBack`, `brand` props와 `back` 이벤트를 제공합니다. 우측 버튼은 `actions` 슬롯으로 전달합니다. 아이콘만 있는 버튼에는 `aria-label`을 지정합니다.
- `AppNavigation`: `activeNav`와 `variant`(`bottom` 또는 `sidebar`)를 받습니다. 메뉴 정보는 이 컴포넌트 한 곳에서 관리합니다.
- `AppIcon`: `name`으로 아이콘을 선택합니다. 장식용 SVG로 처리하므로 버튼·링크의 접근 가능한 이름은 부모가 제공합니다.

### 라우트 연결

기본적으로 `App.vue`가 라우트 화면을 `MainLayout`으로 감쌉니다. 본문 View에서 다시 `<main>`이나 같은 레이아웃을 중첩하지 않습니다. `ComingSoonView`로 연결된 항목을 실제 도메인 View로 교체하면 됩니다.

| 경로 | 현재 화면 | `activeNav` |
| --- | --- | --- |
| `/` | 피드 준비 안내 | `feed` |
| `/places` | 장소 탐색 준비 안내 | `place` |
| `/trips` | 내 여행 목록 | `trip` |
| `/chats` | 참여 중인 여행 채팅방 목록 | `chat` |
| `/my` | 마이페이지 준비 안내 | `user` |

라우트의 `meta`로 화면 구조를 지정합니다.

| 필드 | 기본값 | 용도 |
| --- | --- | --- |
| `title` | `TRIP THREAD` | 헤더와 브라우저 탭 제목 |
| `activeNav` | 빈 문자열 | 현재 메뉴 및 상세 화면의 상위 메뉴 |
| `showBack` | `false` | 헤더 뒤로가기 버튼 표시 |
| `backTo` | `/` | 뒤로가기 대상. 직접 URL로 진입해도 앱 내부의 지정 화면으로 이동 |
| `showBottomNav` | `true` | 모바일·태블릿 하단 탭 표시. 상세 화면에서는 `false` 지정 |
| `layout` | 기본 레이아웃 | `bare`이면 자동 레이아웃을 생략 |

여행방 상세 화면은 아래처럼 공통 레이아웃에 연결합니다.

```js
{
  path: '/trips/:tripId',
  name: 'trip-detail',
  component: () => import('@/views/trip/TripDetailView.vue'),
  meta: {
    title: '여행방 정보',
    activeNav: 'trip',
    showBack: true,
    backTo: '/trips',
    showBottomNav: false,
  },
}
```

화면별 헤더 액션이 필요하면 해당 라우트에 `meta.layout: 'bare'`를 지정하고 View에서 `MainLayout`을 직접 사용합니다. 같은 레이아웃 컴포넌트를 재사용하며 필요한 props를 명시합니다.

```vue
<script setup>
import MainLayout from '@/layouts/MainLayout.vue'
</script>

<template>
  <MainLayout
    title="여행방 정보"
    active-nav="trip"
    show-back
    back-to="/trips"
    :show-bottom-nav="false"
  >
    <template #header-actions>
      <!-- 실제 화면의 버튼과 이벤트 핸들러를 연결합니다. -->
    </template>
    <section><!-- 도메인 화면 본문 --></section>
  </MainLayout>
</template>
```

공통 내비게이션은 로그인 여부나 자원 권한을 판정하지 않습니다. 인증 담당자가 기존 Axios·인증 Store·라우터 가드를 연결할 때 공개 경로와 보호 경로를 요구사항대로 구분해야 합니다. 현재 안내 화면에는 실제 사용자 데이터와 보호 API 호출이 없습니다.

## 여행방 목록·생성

- `/trips`: 참여 여행 목록을 서버 정렬 순서로 조회합니다. 페이지당 20개를 요청하고 `hasNext`에 따라 더 불러올 수 있습니다. 추가 조회 실패 시 기존 목록을 유지하고 같은 페이지를 재시도합니다.
- `/trips/new`: 여행 이름·시작일·종료일을 입력합니다. 이름은 앞뒤 공백 제거 후 코드 포인트 기준 1~100자이며, 종료일은 시작일과 같거나 이후여야 합니다. 당일 여행을 지원하며 별도 최대 일수 제한은 없습니다.
- 생성 성공 후 **멤버 초대**를 선택하면 새 여행방 상세의 초대 폼이 열리고, **나중에**를 선택하면 내 여행 목록으로 이동합니다. 생성 오류 시 입력값을 유지하고 서버 필드 오류 또는 인증·권한·네트워크 안내를 표시합니다. 네트워크 실패는 서버에서 생성됐을 가능성이 있으므로 목록을 확인한 뒤 재시도합니다.
- `src/api/trip.js`에서 기존 Axios 인스턴스로 `GET /trips`, `POST /trips`를 호출합니다. 인증 Store·Access 헤더·재발급·라우터 가드는 인증 담당자의 연결이 필요합니다. 실제 보호 API 연동에는 해당 인증 구성이 선행되어야 합니다.
- 목록 카드에서 `/trips/:tripId`로 이동합니다. 상세에서는 `GET /trips/{tripId}`로 여행 기간, 참여 멤버, 대기 중인 초대를 확인할 수 있습니다. 헤더의 뒤로가기는 내 여행 목록으로 이동합니다.
- 상세의 **멤버 초대**에서 닉네임을 검색해 여러 명을 선택하고 초대를 보낼 수 있습니다. 발송에 성공하면 대기 중인 초대에 바로 표시됩니다. Mock에서는 `서준`, `지우`를 검색해 발송을 확인할 수 있습니다.
- 내 여행의 **초대 관리**(`/trips/invitations`)에서 받은 초대를 수락·거절하고, 보낸 초대의 상태를 확인하거나 거절된 초대를 다시 보낼 수 있습니다. Mock의 받은 초대 두 건은 각각 수락과 거절에 사용할 수 있고, 보낸 초대에는 대기·수락·거절 이력이 있습니다.
- 상세에서 **여행방 나가기**를 확인하면 `DELETE /trips/{tripId}/members/me`를 호출하고 내 여행 목록을 다시 조회합니다. 확인 화면에는 나가는 시점에 마지막 멤버라면 여행방과 공동 일정이 삭제된다고 안내합니다.

## 여행 채팅 목록

- `/chats`는 내 여행과 동일한 `GET /trips`를 사용합니다. 서버가 반환한 순서로 참여 중인 여행방, 최근 메시지, 읽지 않은 메시지 수를 표시하고 `hasNext`에 따라 다음 페이지를 불러옵니다.
- 목록에서 방을 선택하면 `/chats/:tripId`로 이동합니다. 최신 메시지 30건을 먼저 표시하고, 위로 스크롤하거나 **이전 메시지 불러오기**를 누르면 현재 위치를 유지하면서 이전 내역을 추가합니다.
- `VITE_TRIP_MOCK=true`이면 제주 겨울 여행에서 이전 내역을 불러오는 흐름을, 부산 주말 여행에서 빈 채팅방을 확인할 수 있습니다.

### 인증 없이 개발용 데이터로 확인

`.env.local`에 `VITE_TRIP_MOCK=true`를 지정한 뒤 개발 서버를 다시 실행하면 여행방 미리보기를 사용할 수 있습니다. 기본값은 `false`입니다.

```dotenv
VITE_TRIP_MOCK=true
```

이 모드에서는 화면에 미리보기 안내가 표시되며, 샘플 여행 2개로 시작합니다. 제주 겨울 여행은 대기 초대가 있는 상세 화면을, 부산 주말 여행은 대기 초대가 없는 화면을 확인할 수 있습니다. 생성한 여행은 메모리에만 보관되어 새로고침하면 초기화됩니다. 실제 API 실패 시 Mock으로 자동 전환하지 않으며, 프로덕션 빌드에서는 이 값이 `true`여도 Mock 코드와 데이터가 제외됩니다.

`npm test`로 날짜·여행명 검증의 경계값 테스트를 실행할 수 있습니다. 브라우저 확인 시에는 정상 목록·빈 목록·추가 페이지·조회 실패 및 재시도·인증 실패·생성 검증·중복 제출·생성 후 목록 갱신을 각각 확인합니다. Mock 검증과 실제 백엔드 연동 검증은 구분합니다.

### 개발용 미리보기

- `/layout-preview`: 색상·타이포그래피·내비게이션·헤더 액션 확인
- `/layout-preview/detail`: 하단 탭 숨김·직접 진입 뒤로가기·긴 본문 스크롤 확인
- `/dev/health`: 기존 백엔드 연결 확인

위 세 경로와 안내 화면의 미리보기 링크는 `import.meta.env.DEV`에서만 제공하며 프로덕션 빌드에는 포함하지 않습니다. 알 수 없는 경로는 404 안내로 연결합니다. 개발용 미리보기는 API를 호출하지 않습니다.

화면 검증 시 `320/390/768/1024/1440px`에서 가로 넘침, 메뉴 활성 표시, 하단 탭의 본문 가림, 상세 화면의 뒤로가기와 스크롤을 확인합니다. 키보드로는 첫 Tab의 본문 건너뛰기, 메뉴 이동, 헤더 액션의 포커스를 확인합니다.

## PR 검증

```bash
npm run lint
npm run format:check
npm run build
```

[프론트엔드 개발 컨벤션](https://github.com/TRIP-Thread/docs/blob/main/conventions/frontend-convention.md) · [프로젝트 폴더 및 패키지 구조](https://github.com/TRIP-Thread/docs/blob/main/conventions/project-structure.md)
