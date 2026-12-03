
function analizarNumero(texto) {
  const limpio = String(texto).trim().replace(',', '.');
  const match = limpio.match(/^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/);
  if (!match) return null;

  const signo = match[1] === '-' ? -1 : 1;
  const parteEntera = match[2] || '0';
  const parteDecimal = match[3] || match[4] || '';
  const expExplicito = match[5] ? Number(match[5]) : 0;

  const bruto = parteEntera + parteDecimal;
  const unitPos = parteEntera.length + expExplicito;
  const parteFraccionariaReal = unitPos > 0 ? bruto.slice(unitPos) : bruto;
  const esEntero = /^0*$/.test(parteFraccionariaReal);

  let esImpar = false;
  if (esEntero && unitPos >= 1 && unitPos <= bruto.length) {
    esImpar = Number(bruto[unitPos - 1]) % 2 !== 0;
  }

  const digitos = bruto.replace(/^0+/, '');
  if (digitos.length === 0) {
    return { signo: 1, mantisa: 0, exp10: 0, esEntero: true, esImpar: false };
  }

  const exp10 = expExplicito + (parteEntera.replace(/^0+/, '').length - 1);
  const significativos = digitos.slice(0, 16);
  const mantisa = Number(
    significativos.length > 1
      ? `${significativos[0]}.${significativos.slice(1)}`
      : significativos[0]
  );

  return { signo, mantisa, exp10, esEntero, esImpar };
}

function crearBigNumber(signo, log10Total) {
  if (!isFinite(log10Total)) {
    if (log10Total < 0) return 0;
    return signo < 0 ? '-∞' : '∞';
  }
  const exponente = Math.floor(log10Total);
  const mantisa = Math.pow(10, log10Total - exponente);
  return { __bigNumber: true, signo, mantisa, exponente };
}

function calcular(n1, n2, operacion, raw1 = n1, raw2 = n2) {
  if (operacion === "sumar") return n1 + n2;
  if (operacion === "restar") return n1 - n2;
  if (operacion === "multiplicar") return multiplicarGrande(n1, n2, raw1, raw2);
  if (operacion === "dividir") return dividirGrande(n1, n2, raw1, raw2);
  if (operacion === "potencia") return potenciaGrande(n1, n2, raw1, raw2);
  if (operacion === "porcentaje") return n2 !== 0 ? (n1 / n2) * 100 : "Error (÷0)";
}

function multiplicarGrande(n1, n2, raw1 = n1, raw2 = n2) {
  const res = n1 * n2;
  if (isFinite(res) && (res !== 0 || n1 === 0 || n2 === 0)) return res;

  const a = analizarNumero(raw1);
  const b = analizarNumero(raw2);
  if (!a || !b) return "Entrada inválida";
  if (a.mantisa === 0 || b.mantisa === 0) return 0;

  const signo = a.signo * b.signo;
  const log10Total = a.exp10 + Math.log10(a.mantisa) + b.exp10 + Math.log10(b.mantisa);
  return crearBigNumber(signo, log10Total);
}

function dividirGrande(n1, n2, raw1 = n1, raw2 = n2) {
  const a = analizarNumero(raw1);
  const b = analizarNumero(raw2);
  if (!a || !b) return "Entrada inválida";
  if (b.mantisa === 0) return "Error (÷0)";
  if (a.mantisa === 0) return 0;

  const res = n1 / n2;
  if (isFinite(res) && res !== 0) return res;

  const signo = a.signo * b.signo;
  const log10Total = (a.exp10 + Math.log10(a.mantisa)) - (b.exp10 + Math.log10(b.mantisa));
  return crearBigNumber(signo, log10Total);
}

function potenciaGrande(base, exp, rawBase = base, rawExp = exp) {
  const b = analizarNumero(rawBase);
  const e = analizarNumero(rawExp);
  if (!b || !e) return "Entrada inválida";

  if (e.mantisa === 0) return 1;
  if (b.mantisa === 0) return e.signo < 0 ? "Error (÷0)" : 0;
  if (b.signo < 0 && !e.esEntero) return "Error (base negativa)";
  if (b.mantisa === 1 && b.exp10 === 0) {
    return (b.signo < 0 && e.esImpar) ? -1 : 1;
  }

  const valorExp = e.signo * e.mantisa * Math.pow(10, e.exp10);
  const log10Base = b.exp10 + Math.log10(b.mantisa);
  const log10Total = log10Base * valorExp;

  // Para resultados normales dentro del rango estándar, conserva precisión exacta
  if (log10Total >= -6 && log10Total < 15 && isFinite(base) && isFinite(exp)) {
    const resultado = base ** exp;
    if (isFinite(resultado) && resultado !== 0) return resultado;
  }

  const signo = (b.signo < 0 && e.esImpar) ? -1 : 1;
  return crearBigNumber(signo, log10Total);
}

function limpiarNotacionCientifica(str) {
  return str
    .replace(/(\.\d*?[1-9])0+e/, '$1e')
    .replace(/\.0+e/, 'e')
    .replace(/e([+-])0+(\d)/, 'e$1$2');
}

function formatearResultado(valor) {
  if (typeof valor === 'string') return valor;

  if (valor && valor.__bigNumber) {
    let mantisa = valor.mantisa;
    let exponente = valor.exponente;

    if (mantisa >= 10) {
      mantisa /= 10;
      exponente += 1;
    }
    let redondeada = Number(mantisa.toFixed(6));
    if (redondeada >= 10) {
      redondeada /= 10;
      exponente += 1;
    }

    const m = redondeada.toFixed(6).replace(/\.?0+$/, '');
    const prefijoExp = exponente >= 0 ? '+' : '';
    return `${valor.signo < 0 ? '-' : ''}${m}e${prefijoExp}${exponente}`;
  }

  if (isNaN(valor)) return "Entrada inválida";
  if (!isFinite(valor)) return valor > 0 ? '∞' : '-∞';

  if (Math.abs(valor) >= 1e15 || (Math.abs(valor) < 1e-6 && valor !== 0)) {
    return limpiarNotacionCientifica(valor.toExponential(6));
  }

  return Number.isInteger(valor) ? valor : parseFloat(valor.toFixed(10));
}

function procesarCalculo() {
  const v1 = document.getElementById("num1").value;
  const v2 = document.getElementById("num2").value;
  const op = document.getElementById("operacion").value;

  if (v1.trim() === "" || v2.trim() === "") {
    document.getElementById("valorResultado").textContent = "Ingresa números";
    return;
  }

  const n1 = parseFloat(v1.replace(',', '.'));
  const n2 = parseFloat(v2.replace(',', '.'));

  const res = calcular(n1, n2, op, v1, v2);
  const resultadoFinal = formatearResultado(res);

  const box = document.querySelector('.resultado-box');
  box.classList.add('calculando');
  document.getElementById("valorResultado").textContent = resultadoFinal;

  setTimeout(() => box.classList.remove('calculando'), 400);
}

function borrar() {
  document.getElementById("num1").value = "";
  document.getElementById("num2").value = "";
  document.getElementById("valorResultado").textContent = "0";
}
