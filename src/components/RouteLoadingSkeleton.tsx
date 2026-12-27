export default function RouteLoadingSkeleton({ rows = 1 }: { rows?: number }) {
  return (
    <div className='py-6' aria-busy='true'>
      <div className='mb-6 h-7 w-32 rounded bg-gray-200 dark:bg-gray-800 animate-pulse' />
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className='mb-8'>
          <div className='mb-4 h-5 w-24 rounded bg-gray-200 dark:bg-gray-800 animate-pulse' />
          <div className='grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8'>
            {Array.from({ length: 12 }).map((_, index) => (
              <div key={index} className='w-full'>
                <div className='aspect-[2/3] w-full rounded-lg bg-gray-200 dark:bg-gray-800 animate-pulse' />
                <div className='mt-2 h-4 w-3/4 rounded bg-gray-200 dark:bg-gray-800 animate-pulse' />
                <div className='mt-1.5 h-3 w-1/2 rounded bg-gray-200 dark:bg-gray-800 animate-pulse' />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
