# Especificar e Construir com IA

Repositório do módulo **Especificar e Construir com IA**. Aqui cada aluno sobe, no **seu próprio branch**, os artefatos criados durante o módulo (especificações, prompts, código, documentação etc.).

> O branch `main` contém apenas as instruções. **Não faça commits diretamente na `main`.**

## Como enviar seus artefatos

1. **Clone o repositório**

   ```bash
   git clone https://github.com/flaviocrispin/especificar-e-construir-com-ia.git
   cd especificar-e-construir-com-ia
   ```

2. **Crie o seu branch** usando o padrão `aluno/nome-sobrenome` (minúsculas, sem acentos, palavras separadas por hífen):

   ```bash
   git checkout -b aluno/maria-silva
   ```

3. **Organize seus artefatos** em uma pasta com o seu nome, separando por aula ou atividade:

   ```
   maria-silva/
   ├── aula-01/
   │   └── especificacao.md
   ├── aula-02/
   │   └── ...
   └── projeto-final/
       └── ...
   ```

4. **Faça commit e envie o branch**

   ```bash
   git add .
   git commit -m "Adiciona artefatos da aula 01"
   git push -u origin aluno/maria-silva
   ```

5. Nas próximas entregas, continue no mesmo branch:

   ```bash
   git checkout aluno/maria-silva
   git pull
   # ... adicione/edite arquivos ...
   git add .
   git commit -m "Adiciona artefatos da aula 02"
   git push
   ```

## Permissão para enviar

Para fazer `push` é preciso ter acesso de colaborador. Envie seu usuário do GitHub ao professor para receber o convite. Alternativamente, faça um **fork** do repositório, trabalhe no seu branch e abra um Pull Request apontando para o branch `aluno/nome-sobrenome`.

## Boas práticas

- Não envie senhas, chaves de API, tokens ou arquivos `.env`.
- Não envie ambientes virtuais (`.venv`, `node_modules`) nem arquivos grandes/binários desnecessários.
- Use mensagens de commit claras, descrevendo o que foi entregue.
- Mexa apenas no seu branch e na sua pasta.
