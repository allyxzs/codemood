# Changelog

## 1.1.0 — 2026-12-12

Super update medida: correções caçadas executando o código, novidades coerentes e testes de 31 para 61.

- Exportação estática opcional para GitHub Pages (`npm run build:static`, caminho `/codemood`): demo, análise e importação pública direto do navegador; OAuth somente na versão com servidor, com aviso honesto no botão de login.
- Painel de autores e ritmo: tom predominante e percentual positivo por autor, dias ativos e maior sequência de dias da amostra.
- Exportação CSV do diário (BOM, campos citados, neutralização de fórmulas de planilha).
- Busca do diário insensível a acentos e pelo nome do repositório.
- Importação aceita URL sem esquema, `www.`, remoto SSH e URL de branch (`.../tree/<branch>`); erro de cota informa em quantos minutos renova.
- Dicionário PT/EN: `orgulhoso/a`, `frustrado/a`, `cansada`, `exausta`, `caótico/a`, `animado/a`, `happy`, `excited`, `angry` e `raiva`; apóstrofo tipográfico (`don’t ask`) reconhecido.
- Negação com intensificadores e auxiliares (`não estou nada cansado`, `not at all tired`, `nem um pouco cansado`) sem engolir a cláusula seguinte (`not happy but proud`).
- `works on my machine` cancela só o sinal `it works`, não toda a felicidade da mensagem.
- Correções de robustez: commit do mês exige `YYYY-MM` completo; timeline ignora datas inválidas e rotula meses com ano; commits malformados/duplicados da API são descartados; um projeto salvo corrompido não apaga os demais; empate de tom predominante favorece o neutro; `APP_URL` inválida desliga o OAuth em vez de gerar erro 500; limite de 8 projetos avisa qual saiu.
- Capturas reais e GIF no README; CI com concorrência cancelável, timeout e build estático verificado; workflow de Pages.

## 1.0.0 — 2026-11-24

Primeira versão funcional do CodeMood.

- Dashboard responsivo em português, temas escuro e claro e identidade visual própria.
- Demo com dois projetos fictícios, importação pública via GitHub REST e branch configurável.
- Análise local PT/EN com seis humores e explicação das correspondências.
- Timeline semanal/mensal, distribuição, comparação, destaques e commit do mês.
- Filtros de data, projeto, autor e humor; busca e paginação do diário.
- Exportação de PNG e JSON, armazenamento local e remoção de projetos.
- OAuth opcional com PKCE, validação de state e sessões cifradas.
- Testes automatizados, CI, documentação e licença MIT.

Extras planejados estão separados no roadmap do README.
