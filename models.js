'use strict';
/* model id or name -> maker icon (LobeHub icons, MIT) */
function modelIcon(name) {
  const key = [['qwen', 'qwen'], ['gemma', 'gemma'], ['kimi', 'kimi'], ['deepseek', 'deepseek'], ['minimax', 'minimax'], ['glm', 'zai'], ['claude', 'claude'], ['gpt', 'openai'], ['gemini', 'gemma']].find(k => String(name).toLowerCase().includes(k[0]));
  if (!key) return null;
  const i = document.createElement('img');
  i.className = ['openai', 'kimi', 'zai'].includes(key[1]) ? 'mi ink' : 'mi'; i.alt = ''; i.src = `media/models/${key[1]}.svg`;
  return i;
}
function modelName(name, label) {
  const s = document.createElement('span'), i = modelIcon(name);
  s.className = 'mn';
  if (i) s.append(i);
  s.append(label || name);
  return s;
}
