// Las reglas de asistencia y horarios usan la hora de Bolivia (ver src/main.ts).
// Los tests se ejecutan igual en el PC local y en el CI (que corre en UTC).
process.env.TZ = 'America/La_Paz';
