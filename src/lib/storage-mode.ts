export function getStorageType(): string {
  const runtimeType =
    typeof window !== 'undefined'
      ? (window as unknown as { RUNTIME_CONFIG?: { STORAGE_TYPE?: string } })
          .RUNTIME_CONFIG?.STORAGE_TYPE
      : undefined;

  return (
    runtimeType ||
    process.env.NEXT_PUBLIC_STORAGE_TYPE ||
    process.env.STORAGE_TYPE ||
    'localstorage'
  );
}

export function isLocalStorageMode(): boolean {
  return getStorageType() === 'localstorage';
}
