// Quote CSV fields and prevent formula interpretation of imported text by spreadsheets.
export function csvCell(value:unknown){
  const text=String(value??'');
  const unsafe=typeof value!=='number'&&/^(?:[\s\u0000-\u001f]*[=+\-@＝＋－＠]|[\t\r\n])/.test(text);
  return '"'+(unsafe?"'"+text:text).replace(/"/g,'""')+'"';
}
