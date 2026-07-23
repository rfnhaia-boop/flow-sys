# Proxy reverso na VPS

Quando a API estiver atrás de Nginx, habilite `REVERSE_PROXY_ENABLED=true` e informe em
`REVERSE_PROXY_KNOWN_PROXIES` somente o IP que o Nginx usa para chegar à API, separado por
vírgula quando houver mais de um. Não use uma rede ampla nem o IP público de clientes.

O Nginx precisa encaminhar `X-Forwarded-For` e `X-Forwarded-Proto`. A API só aceita esses
headers de proxies declarados e os processa antes de redirecionar HTTPS e de aplicar rate limit.
Assim, o limitador usa o IP real do cliente e `X-Forwarded-Proto: https` evita loop de redirect.

Exemplo de bloco Nginx:

```nginx
location /api/ {
    proxy_pass http://api:8080/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

Após o deploy, confira `/health` via HTTPS, uma rota limitada e os logs da API. Se a API for
exposta diretamente sem proxy, mantenha `REVERSE_PROXY_ENABLED=false`.
