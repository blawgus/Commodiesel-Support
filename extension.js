const vscode = require('vscode');

function activate(context) {
  let typeMap = {};

  const provider = vscode.languages.registerCompletionItemProvider(
    'commodiesel',
    {
      provideCompletionItems(document, position) {
        const lineNum = position.line;
        typeMap = {};

        // --- 1) Scan document to detect variable types ---
        const varCandidates = new Set();
        for (let i = 0; i <= lineNum; i++) {
          const raw = document.lineAt(i).text;
          const text = raw.trim();

          // local x = sprite.new(...)
          let assign = text.match(/(?:local\s+)?([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)\.new\s*\(/);
          if (assign) {
            const varName = assign[1];
            const lib = assign[2];
            if (lib === 'sprite') typeMap[varName] = 'SpriteObject';
            else if (lib === 'texture') typeMap[varName] = 'TextureObject';
            varCandidates.add(varName);
            continue;
          }

          // chained clone returns: local a = b:Clone()
          let chain = text.match(/(?:local\s+)?([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*):([A-Za-z_]\w*)\s*\(/);
          if (chain) {
            const varName = chain[1];
            const baseVar = chain[2];
            const method = chain[3];
            if (typeMap[baseVar] === 'SpriteObject' && method === 'Clone') {
              typeMap[varName] = 'SpriteObject';
              varCandidates.add(varName);
            }
            continue;
          }

          // collect all tokens
          const tokens = raw.match(/\b[A-Za-z_]\w*\b/g);
          if (tokens) for (const t of tokens) varCandidates.add(t);
        }

        const luaKeywords = new Set([
          'if','then','else','elseif','end','repeat','until','for','while','do','function','break','return','local'
        ]);
        const globalsList = new Set(['stop','beep','os','gpio','control','render','texture','sprite','sound']);
        const vars = [...varCandidates].filter(v => !luaKeywords.has(v) && !globalsList.has(v));

        // --- 2) Determine context ---
        const fullLine = document.lineAt(position).text;
        const left = fullLine.substring(0, position.character);

        // Word prefix for variable completion
        const wordPrefixMatch = left.match(/([A-Za-z_]\w*)$/);
        const wordPrefix = wordPrefixMatch ? wordPrefixMatch[1] : '';

        // Colon/dot context detection
        const objMatch = left.match(/([A-Za-z_]\w*)([:.])$/);
        if (objMatch) {
          const target = objMatch[1];
          const sep = objMatch[2];
          const type = typeMap[target];

          // --- Object method/properties ---
          if (type === 'SpriteObject' && sep === ':') {
            return [
              createMethodCompletion('Destroy', false),
              createMethodCompletion('Clone', false)
            ];
          }

          if (type === 'TextureObject' && sep === ':') {
            return [
              createMethodCompletion('SetPixels', false, '${1:pixeldata}, ${2:offset}'),
              createMethodCompletion('Destroy', false)
            ];
          }

          if (target === 'render' && sep === '.') {
            return ['text','graphics','priority','textbg','graphicsbg'].map(p =>
              new vscode.CompletionItem(p, vscode.CompletionItemKind.Property)
            );
          }

          // Global factories
          if (target === 'texture' && sep === '.') {
            return [createFactoryCompletion('texture', 'TextureObject', 'new', '${1:size}, ${2:pixeldata}', fullLine)];
          }
          if (target === 'sprite' && sep === '.') {
            return [createFactoryCompletion('sprite', 'SpriteObject', 'new', '${1:texture}, ${2:size}, ${3:position}', fullLine)];
          }

          // Other globals omitted for brevity (sound, os, gpio, control)
        }

        // --- 3) Global completion ---
        if (left.trim().startsWith('local') || left.trim() === '') {
          const globals = ['stop','beep','os','gpio','control','render','texture','sprite','sound'];
          const items = [];
          for (const g of globals) {
            if (!wordPrefix || g.startsWith(wordPrefix)) {
              const item = new vscode.CompletionItem(g, vscode.CompletionItemKind.Variable);
              if (g === 'stop' || g === 'beep') item.insertText = new vscode.SnippetString(`${g}($0)`);
              items.push(item);
            }
          }
          return items;
        }

        // --- 4) Variable completion ---
        if (wordPrefix) {
          const varItems = [];
          for (const v of vars) if (v.startsWith(wordPrefix)) varItems.push(new vscode.CompletionItem(v, vscode.CompletionItemKind.Variable));
          for (const [k, t] of Object.entries(typeMap)) {
            if (k.startsWith(wordPrefix)) {
              const it = new vscode.CompletionItem(k, vscode.CompletionItemKind.Variable);
              it.detail = t;
              varItems.push(it);
            }
          }
          if (varItems.length) return varItems;
        }

        // --- 5) Keywords ---
        const keywords = ['if','then','else','elseif','end','repeat','until','for','while','do','function','break','return','local'];
        if (!left || /\s$/.test(left)) {
          if (wordPrefix) return keywords.filter(k => k.startsWith(wordPrefix)).map(k => new vscode.CompletionItem(k, vscode.CompletionItemKind.Keyword));
          return keywords.map(k => new vscode.CompletionItem(k, vscode.CompletionItemKind.Keyword));
        }

        return undefined;
      }
    },
    ':', '.' // Trigger characters for colon/dot completion
  );

  context.subscriptions.push(provider);

  // ---------------- HELPERS ----------------
  function createMethodCompletion(name, includeVar = false, snippet = '') {
    const it = new vscode.CompletionItem(name, vscode.CompletionItemKind.Method);
    // Insert only method call (without variable)
    if (!snippet) it.insertText = new vscode.SnippetString(`${name}($0)`);
    else it.insertText = new vscode.SnippetString(`${name}(${snippet})`);
    return it;
  }

  function createFactoryCompletion(lib, type, method, args, fullLine) {
    const item = new vscode.CompletionItem(method, vscode.CompletionItemKind.Function);
    const alreadyAssigned = fullLine.includes('=');
    if (alreadyAssigned) item.insertText = new vscode.SnippetString(`${lib}.${method}(${args})`);
    else {
      const defaultName = type === 'SpriteObject' ? 'mySprite' : type === 'TextureObject' ? 'myTexture' : 'myObject';
      item.insertText = new vscode.SnippetString(`local \${1:${defaultName}} = ${lib}.${method}(${args})`);
    }
    return item;
  }
}

function deactivate() {}

module.exports = { activate, deactivate };
