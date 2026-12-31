# Leitura bíblica 2027 — IPJA

Aplicativo estático para acompanhar a leitura da Bíblia em 2027, com a identidade visual da Igreja Presbiteriana do Jardim América. Não requer PHP, Node, banco de dados, autenticação ou qualquer chave.

- Calendário anual, três leituras por dia de segunda a sábado, domingos livres.
- Marcações persistidas no navegador por meio de `localStorage` e backup JSON manual.
- PWA instalável e funcional offline após o primeiro carregamento online bem-sucedido.
- Identidade cromática e tipográfica do tema IPJA Blocks; logo da IPJA obtido do repositório da igreja.
- Plano independente gerado por `tools/generate-plan.py`, cobrindo os 1.189 capítulos da Bíblia protestante.

## Deploy no Coolify

1. Crie um recurso a partir deste repositório (use a integração GitHub para um repositório privado).
2. Selecione o build pack **Static**, branch `main`, diretório base `/` e diretório de publicação `/`, porta `80`. Deixe comandos de instalação e build vazios.
3. Configure o domínio com HTTPS e faça o deploy.

O ponto de entrada é `index.html`; a navegação usa hashes. Não é necessário configurar regras personalizadas Nginx, PHP ou volume persistente. Se a instalação oferecer a opção de diretório de publicação, mantenha o diretório raiz. O aplicativo deve ser servido em subdomínio próprio; as marcações ficam associadas à origem do site. Ao mudar domínio ou navegador, exporte e importe o progresso.

Para testar localmente:

```sh
python3 -m http.server 8080
```

Acesse <http://localhost:8080>. HTTPS (ou localhost) é necessário para o Service Worker.

## Fontes

Crimson Pro e Source Sans 3, sob SIL Open Font License, incluídas localmente em `assets/`; os arquivos de licença são `crimson-OFL.txt` e `source-OFL.txt`. A fonte Source Sans 3 foi reduzida ao conjunto latino e renomeada internamente para IPJA Sans.
