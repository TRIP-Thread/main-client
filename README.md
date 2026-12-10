# TRIP THREAD · Frontend

TRIP THREAD 프론트엔드 저장소입니다.

## Project

여행의 발견부터 공동 일정 수립까지,
실시간 소통을 기반으로 여행을 계획하는 플랫폼입니다.

## Tech Stack

TBD

## Branch Strategy

| Branch | Description |
| --- | --- |
| `main` | 안정적인 배포용 브랜치 |
| `develop` | 기능 개발 및 통합 브랜치 (Default) |
| `feat/*` | 신규 기능 개발 |
| `fix/*` | 버그 및 오류 수정 |
| `refactor/*` | 코드 구조 및 품질 개선 |
| `design/*` | UI 및 스타일 변경 |
| `docs/*` | 문서 작성 및 수정 |
| `test/*` | 테스트 코드 작성 및 수정 |
| `chore/*` | 환경 설정 및 기타 작업 |
| `build/*` | 빌드 및 의존성 관련 변경 |
| `ci/*` | CI/CD 설정 변경 |

모든 작업 브랜치는 최신 `develop`을 기준으로 생성합니다.

### Merge Strategy

| Source | Target | Merge Method |
| --- | --- | --- |
| 작업 브랜치 | `develop` | Squash and Merge |
| `develop` | `main` | Create a Merge Commit |

## Collaboration

- 공통 Issue / PR Template 적용
- Issue 기반 기능 개발
- Git Convention 준수
- CodeRabbit AI 1차 코드 리뷰
- 팀원 2차 코드 리뷰 및 승인 후 Merge

상세 협업 규칙 및 Git 컨벤션은
[CONTRIBUTING.md](https://github.com/ORGANIZATION/.github/blob/main/CONTRIBUTING.md)를
참고해 주세요.

## Getting Started

프로젝트 초기 환경 구축 이후 작성 예정입니다.
