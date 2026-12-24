function runIntegrityChecks(conn) {
  const integrityRow = conn.get('PRAGMA integrity_check;');
  const integrityStatus = integrityRow ? Object.values(integrityRow)[0] : 'unknown';
  const fkViolations = conn.all('PRAGMA foreign_key_check;');

  return {
    ok: integrityStatus === 'ok' && fkViolations.length === 0,
    integrity: integrityStatus,
    foreignKeyViolations: fkViolations,
  };
}

module.exports = { runIntegrityChecks };
