// components/icons/BellLottie.tsx
import React, { useRef, useImperativeHandle, forwardRef } from 'react';
import LottieView from 'lottie-react-native';

export type BellLottieHandle = {
  play: (fromFrame?: number, toFrame?: number) => void;
  reset: () => void;
};

type Props = {
  size?: number;
};

const BellLottie = forwardRef<BellLottieHandle, Props>(({ size = 32 }, ref) => {
  const animRef = useRef<LottieView>(null);

  useImperativeHandle(ref, () => ({
    play: (from, to) => {
      if (from != null && to != null) {
        animRef.current?.play(from, to);
      } else {
        animRef.current?.reset();
        animRef.current?.play();
      }
    },
    reset: () => animRef.current?.reset(),
  }));

  return (
    <LottieView
      ref={animRef}
      source={require('../../assets/lottie/bell.json')}
      autoPlay={false}
      loop={false}
      style={{ width: size, height: size }}
    />
  );
});

export default BellLottie;
