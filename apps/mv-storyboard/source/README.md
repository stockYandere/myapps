# MV Storyboard

Android 8 이상에서 가사를 컷으로 나누고 GPT 응답을 연결해 NAI Pocket으로 보내는 앱입니다. 프로젝트와 자주 쓰는 문구, 요청문은 기기에 저장됩니다. 앱을 삭제하면 함께 지워집니다.

## 사용법

1. 기획 탭에서 SRT를 열고 **스토리와 연출** 한 칸에 전체 이야기와 구간별 연출을 함께 입력합니다. 이전 프로젝트는 스토리 아래에 빈 줄을 두고 연출이 이어집니다. 둘 중 하나만 작성했다면 그 내용만 표시합니다.
2. **요청문 수정**에서 공통 지시문과 예시를 편집하고 저장합니다. 모든 프로젝트에 적용됩니다. 기본값 복원 후 저장하면 영어 문장 중심의 기본 요청문을 다시 사용합니다.
3. **GPT 요청문 복사**를 눌러 ChatGPT에 붙여넣습니다. 현재 프로젝트의 스토리와 연출, 가사, 컷 번호와 응답 형식이 자동으로 붙습니다.
4. 보드에서 **GPT JSON 가져오기**를 선택하고 파일을 열거나 응답을 붙여넣습니다. 컷을 눌러 장면과 인물별 프롬프트를 수정할 수 있습니다.
5. 출력 탭에서 NAI Pocket으로 보내거나 전체 복사, JSON 내보내기를 사용합니다. NAI Pocket(R) 0.11.52 이상이 필요합니다.

## 앱 업데이트

앱 실행 시 공개 버전 정보를 확인합니다. 상단 ⋯ 메뉴의 **앱 업데이트 확인**으로 직접 확인할 수 있습니다. 네트워크 요청에 프로젝트나 프롬프트를 넣지 않습니다.
새 버전 설치를 선택하면 APK 크기, SHA-256, 패키지명, 버전, 서명을 확인한 뒤 Android 설치 화면을 엽니다. 처음에는 이 앱의 설치 권한을 허용해야 할 수 있습니다.

## 빌드와 배포

JDK 17 이상, Android SDK 36과 Build Tools 36, zip을 준비하고 이 디렉터리에서 실행합니다.

```sh
node tests/model.js
CHROMIUM=/usr/bin/chromium python3 tests/phone-ui.py
bash build.sh "$ANDROID_HOME/platforms/android-36/android.jar" "$ANDROID_HOME/build-tools/36.0.0"
```

화면 테스트에는 Python Playwright와 Chromium이 필요합니다. 서명 키를 지정하지 않으면 dist/unsigned.apk가 생성됩니다. 정식 버전은 기존 서명 키의 절대 경로와 비밀번호를 각각 MV_KEYSTORE와 MV_KEY_PASSWORD 환경 변수에 설정해 빌드합니다. 비공개 키와 비밀번호는 저장소에 포함하지 않습니다.

버전을 올릴 때 AndroidManifest.xml의 versionCode와 versionName, 앱 이름의 버전 표기를 함께 변경합니다. 서명한 뒤 아래 명령으로 배포 파일을 준비합니다. 기존 정식 서명과 일치해야 합니다.

```sh
python3 release.py "$ANDROID_HOME/build-tools/36.0.0" "이번 버전 변경 내용"
```

생성된 APK와 latest.json, history.json을 소스 변경과 함께 myapps의 main 브랜치 apps/mv-storyboard 경로에 반영합니다. 앱은 이 경로에서 최신 버전과 설치 파일을 읽습니다.
