#!/bin/bash
# 用法：./prep.sh 110020 [uploads資料夾]   （110020 = 檔名開頭的考試代碼；uploads 可能殘留舊考試的檔，所以一定要給代碼）
C=$1; U=${2:-/mnt/user-data/uploads/考畢題答}; rm -f s?.pdf a?.pdf m?.pdf
for p in "（一）:1" "（二）:2" "(三):3" "(四):4" "(五):5" "(六):6"; do k=${p%%:*}; i=${p##*:}
  for f in "$U"/${C}_*.pdf; do b=$(basename "$f")
    [[ "$b" == *"醫學$k"* ]] || continue
    case "$b" in *_ANS*) cp "$f" a$i.pdf;; *_MOD*) cp "$f" m$i.pdf;; *) cp "$f" s$i.pdf;; esac
  done; done; ls *.pdf | tr '\n' ' '; echo
