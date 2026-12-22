import { useEffect, useRef, useState } from "react";

/** Shows the camera and the microphone level before someone joins. */
export function DevicePreview() {
  const video = useRef<HTMLVideoElement>(null);
  const [level, setLevel] = useState(0);
  const [camera, setCamera] = useState<"starting" | "on" | "off">("starting");
  const [microphone, setMicrophone] = useState(true);

  useEffect(() => {
    let stopped = false;
    let context: AudioContext | undefined;
    let timer: number | undefined;
    const streams: MediaStream[] = [];
    // Asked for separately, so that a missing camera does not hide the microphone.
    const open = async (constraints: MediaStreamConstraints) => {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streams.push(stream);
      if (stopped) stream.getTracks().forEach((track) => track.stop());
      return stream;
    };

    void open({ video: true }).then(
      (stream) => {
        if (stopped) return;
        if (video.current) video.current.srcObject = stream;
        setCamera("on");
      },
      () => !stopped && setCamera("off"),
    );
    void open({ audio: true }).then(
      (stream) => {
        if (stopped) return;
        context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaStreamSource(stream).connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        timer = window.setInterval(() => {
          analyser.getFloatTimeDomainData(samples);
          const loudness = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
          setLevel(Math.min(100, Math.round(loudness * 300)));
        }, 100);
      },
      () => !stopped && setMicrophone(false),
    );

    return () => {
      stopped = true;
      window.clearInterval(timer);
      void context?.close();
      streams.forEach((stream) => stream.getTracks().forEach((track) => track.stop()));
    };
  }, []);

  return (
    <div className="grid content-start gap-3">
      <div className="relative grid aspect-video place-items-center overflow-hidden rounded-[10px] bg-room-elevated text-sm text-ekd-ivory">
        <video
          ref={video}
          className={`absolute inset-0 h-full w-full -scale-x-100 object-cover ${camera === "on" ? "" : "hidden"}`}
          autoPlay
          playsInline
          muted
        />
        {camera === "on" ? null : (
          <p className="m-0 px-4 text-center">
            {camera === "starting" ? "Starting your camera…" : "No camera available. You can still join."}
          </p>
        )}
      </div>
      <div>
        <span id="microphone-level" className="text-sm font-semibold">
          {microphone ? "Microphone level" : "No microphone available. You can still join."}
        </span>
        <div
          className="mt-1 h-1.5 overflow-hidden rounded-full bg-ekd-brown/10"
          role="meter"
          aria-labelledby="microphone-level"
          aria-valuenow={level}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span className="block h-full bg-ekd-navy transition-[width] duration-100" style={{ width: `${level}%` }} />
        </div>
      </div>
    </div>
  );
}
