import React from 'react';

/** Shared fixed background + overlay used by Index and SurahPage */
const BackgroundLayer: React.FC = () => (
  <>
    <div
      className="fixed top-0 left-0 right-0 -z-10 bg-center"
      style={{
        backgroundImage: 'var(--app-background-image)',
        backgroundColor: 'hsl(var(--custom-background))',
        backgroundSize: 'var(--app-background-size, cover)',
        backgroundRepeat: 'var(--app-background-repeat, no-repeat)',
        height: '100lvh',
        minHeight: '100vh',
      }}
    />
    <div
      className="fixed top-0 left-0 right-0 -z-10"
      style={{
        backgroundColor: 'hsl(var(--custom-background) / var(--app-background-overlay, 0))',
        height: '100lvh',
        minHeight: '100vh',
      }}
    />
  </>
);

export default React.memo(BackgroundLayer);
