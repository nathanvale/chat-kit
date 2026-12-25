export async function runCommand(
  command: () => Promise<boolean>,
): Promise<void> {
  try {
    if (!(await command())) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(
      `${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 2;
  }
}
