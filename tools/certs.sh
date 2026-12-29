#!/bin/sh
# Some government servers forget to send one link of their certificate chain. Browsers fetch the missing link by themselves; Node does not, and calls the site unsafe.
# This fetches that link from the address written in the certificate, and uses it only if it is signed by an authority this computer already trusts. Checking is never switched off.
#   sh tools/certs.sh host [host...]     prints the path of a file for NODE_EXTRA_CA_CERTS, or nothing when all is well
CA=${CA_FILE:-/etc/ssl/certs/ca-certificates.crt}; d=$(mktemp -d); out=$d/extra.pem; : > "$out"
for h in "$@"; do
  n=${h%%:*}; p=${h##*:}; [ "$p" = "$h" ] && p=443
  timeout 25 openssl s_client -connect "$n:$p" -servername "$n" -showcerts </dev/null > "$d/chain" 2>/dev/null || { echo "$h did not answer" >&2; continue; }
  awk -v d="$d" '/BEGIN CERT/{c++; on=1} on{print > (d "/c" c ".pem")} /END CERT/{on=0}' "$d/chain"; [ -s "$d/c1.pem" ] || { echo "$h sent no certificate" >&2; continue; }
  cat "$d"/c?.pem > "$d/sent.pem"; if openssl verify -CAfile "$CA" -untrusted "$d/sent.pem" "$d/c1.pem" >/dev/null 2>&1; then echo "$h: certificate is complete" >&2; rm -f "$d"/c?.pem; continue; fi
  last=$(ls "$d"/c?.pem | tail -1); add=$d/add.pem; : > "$add"
  for i in 1 2 3; do
    url=$(openssl x509 -in "$last" -noout -text | sed -n 's/.*CA Issuers - URI://p' | head -1); [ -n "$url" ] || break
    timeout 25 curl -fsSL "$url" -o "$d/i.raw" || break; openssl x509 -inform der -in "$d/i.raw" -out "$d/i$i.pem" 2>/dev/null || openssl x509 -in "$d/i.raw" -out "$d/i$i.pem" 2>/dev/null || break
    cat "$d/i$i.pem" >> "$add"; cat "$d/i$i.pem" >> "$d/sent.pem"; last=$d/i$i.pem
    if openssl verify -CAfile "$CA" -untrusted "$d/sent.pem" "$d/c1.pem" >/dev/null 2>&1 && openssl verify -CAfile "$CA" -untrusted "$add" "$d/i1.pem" >/dev/null 2>&1; then cat "$add" >> "$out"; echo "$h: added the missing link" >&2; break; fi
  done
  rm -f "$d"/c?.pem "$d"/i?.pem
done
[ -s "$out" ] && echo "$out"; exit 0
