#!/usr/bin/env bash
# 실제 서버(Oracle)에 게임을 올리는 스크립트
# 사용법 (Git Bash): bash tools/deploy.sh
# - 지금 커밋된 내용(HEAD)만 올린다. 커밋하지 않은 수정은 올라가지 않는다.
# - SSH 키 위치가 다르면 DEPLOY_KEY 환경 변수로 지정한다.
# - DEPLOY_TARGET=test : 실제 수업 서버 대신 동시 작업용 테스트판(https://test.class-village.duckdns.org)에 올린다.
#   보통은 직접 쓰지 않는다: 이 컴퓨터의 동시 작업용 상시 서버(tools/live-server.cjs --main)가 원격 main이 바뀔 때마다 알아서 올린다.
# - DEPLOY_REF : 올릴 커밋 (기본 HEAD)
set -euo pipefail

HOST="${DEPLOY_HOST:-ubuntu@161.33.17.35}"
KEY="${DEPLOY_KEY:-$USERPROFILE/.ssh/class-village.key}"
SSH="ssh"
# 윈도우에서는 키 권한 확인이 맞는 윈도우 기본 SSH를 쓴다
if [ -x /c/Windows/System32/OpenSSH/ssh.exe ]; then
  SSH=/c/Windows/System32/OpenSSH/ssh.exe
  KEY="$(cygpath -w "$KEY" 2>/dev/null || echo "$KEY")"
fi
REF="${DEPLOY_REF:-HEAD}"
if [ "${DEPLOY_TARGET:-}" = test ]; then
  REMOTE_DIR=/opt/class-village-test
  SERVICE=class-village-test
  SITE=https://test.class-village.duckdns.org
elif [ "${DEPLOY_TARGET:-}" = test2 ]; then
  REMOTE_DIR=/opt/class-village-test2
  SERVICE=class-village-test2
  SITE=https://test2.class-village.duckdns.org
else
  REMOTE_DIR=/opt/class-village
  SERVICE=class-village
  SITE=https://class-village.duckdns.org
fi
cd "$(dirname "$0")/.."

# 테스트판에 학생이 여럿 들어와 있으면 올리지 않는다 (올리면 서버가 다시 켜져 모두의 화면이 새로 고쳐진다:
# 2026-12-01 수업 중 다른 컴퓨터에서 올린 것이 자동으로 올라가 30명 가까이 튕겼다). 끝나 사람이 빠지면 상시 서버가 1분 뒤 다시 시도한다.
# 혼자 시험하는 한두 명은 막지 않는다. 그래도 올리려면 DEPLOY_FORCE=1
PORT=2577; [ "${DEPLOY_TARGET:-}" = test2 ] && PORT=2587
if [ -n "${DEPLOY_TARGET:-}" ] && [ -z "${DEPLOY_FORCE:-}" ]; then
  ONLINE="$("$SSH" -i "$KEY" -o BatchMode=yes "$HOST" "curl -s -m 3 http://localhost:$PORT/online || echo 0" | tr -dc '0-9')"
  if [ "${ONLINE:-0}" -ge 3 ]; then
    echo "▶ 테스트판에 지금 ${ONLINE}명이 들어와 있어 올리지 않습니다 (수업 중일 수 있음). 그래도 올리려면 DEPLOY_FORCE=1"
    exit 3
  fi
fi

echo "▶ 커밋 $(git rev-parse --short "$REF") 를 서버($SERVICE)로 보냅니다"
git archive --format=tar "$REF" client server shared package.json package-lock.json \
  | "$SSH" -i "$KEY" -o BatchMode=yes "$HOST" "
    set -e
    exec 9>/tmp/$SERVICE.deploy.lock && flock -w 300 9 # 한 번에 하나만: 상시 서버의 자동 배포와 겹치면 서로 .next 를 지워 서버가 안 켜졌다 (2026-12-27)
    sudo mkdir -p $REMOTE_DIR && sudo chown ubuntu:ubuntu $REMOTE_DIR
    rm -rf $REMOTE_DIR/.next && mkdir -p $REMOTE_DIR/.next
    tar -x -C $REMOTE_DIR/.next
    cd $REMOTE_DIR/.next
    npm ci --no-audit --no-fund --loglevel=error
    npx vite build client --logLevel warn
    cd $REMOTE_DIR
    rm -rf client server shared package.json package-lock.json node_modules
    mv .next/* . && rm -rf .next
    sudo systemctl restart $SERVICE
    sleep 2
    systemctl is-active $SERVICE
  "
# 첫 화면(index.html)은 기기에 저장하지 않게 한다 (한 번 넣으면 다음부터 건너뜀, 세 서버 주소 모두):
# 저장된 옛 첫 화면이 고장 난 옛 코드를 계속 불러, 고친 판을 올려도 로딩에서 멈춘 태블릿이 남았다 (2026-12-28)
"$SSH" -i "$KEY" -o BatchMode=yes "$HOST" bash -s <<'EOF' || echo "▶ 첫 화면 저장 안 함 설정은 못 넣음 (게임 배포는 됨)"
set -e
C=/etc/caddy/Caddyfile
grep -q no-store $C && exit 0
B=$C.bak-$(date +%Y%m%d%H%M%S)
sudo cp $C $B
sudo sed -i '/header .*Cache-Control.*immutable/a\\t\t@page not path /assets/*\n\t\theader @page Cache-Control "no-store"' $C
if ! grep -q no-store $C || ! sudo caddy validate --config $C --adapter caddyfile >/dev/null 2>&1; then sudo cp $B $C; exit 1; fi
sudo systemctl reload caddy
echo "▶ 첫 화면 저장 안 함 설정: $(grep -c no-store $C)곳"
EOF
echo "▶ 완료: $SITE"

# 테스트판2는 늘 테스트판을 따라간다: 테스트판에 올린 같은 커밋을 이어서 올린다 (실패해도 테스트판 배포는 성공으로 둔다)
if [ "${DEPLOY_TARGET:-}" = test ]; then
  DEPLOY_TARGET=test2 DEPLOY_REF="$REF" bash tools/deploy.sh || echo "▶ 테스트판2에는 못 올림 (코드 $?)"
fi
