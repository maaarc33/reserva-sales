// Envia 10 reserves simultànies de la mateixa franja i mostra els codis de resposta
const API = 'http://127.0.0.1:3000/api';
const json = { 'Content-Type': 'application/json' };
const date = process.argv[2] ?? '2027-02-20';

async function call(label, path, options) {
  try {
    const res = await fetch(`${API}${path}`, options);
    console.log(`${label}: ${res.status}`);
    return res;
  } catch (err) {
    console.error(`Ha fallat el pas "${label}":`, err.cause?.code ?? err.message);
    process.exit(1);
  }
}

async function main() {
  console.log('Data de la prova:', date);
  const creds = { name: 'Prova', email: 'prova@test.cat', password: '123456' };

  await call('registre', '/auth/register', {
    method: 'POST', headers: json, body: JSON.stringify(creds)
  });
  const loginRes = await call('login', '/auth/login', {
    method: 'POST', headers: json, body: JSON.stringify({ email: creds.email, password: creds.password })
  });
  const login = await loginRes.json();

  const roomsRes = await call('sales', '/rooms');
  const rooms = await roomsRes.json();

  const body = JSON.stringify({ room: rooms[0]._id, date, startHour: 9, endHour: 10 });
  const headers = { ...json, Authorization: `Bearer ${login.token}` };

  const N = 10;
  const results = await Promise.all(
    Array.from({ length: N }, () =>
      fetch(`${API}/reservations`, { method: 'POST', headers, body }).then(r => r.status)
    )
  );
  console.log('Codis de resposta:', results.join(' '));
  console.log('Reserves creades (201):', results.filter(s => s === 201).length);
}

main().catch(err => console.error('Ha fallat la prova:', err.cause?.code ?? err.message));