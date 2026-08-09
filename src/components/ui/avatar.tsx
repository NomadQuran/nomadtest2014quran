import * as React from "react";
import * as AvatarPrimitive from "@radix-ui/react-avatar";

import { cn } from "@/lib/utils";
import { isImagePreloaded, preloadImage } from "@/lib/imagePreload";

const Avatar = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Root
    ref={ref}
    className={cn("relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full", className)}
    {...props}
  />
));
Avatar.displayName = AvatarPrimitive.Root.displayName;

/**
 * Progressive avatar image: already-warmed bitmaps appear instantly, while
 * first-time loads cross-fade in over the fallback instead of popping.
 */
const AvatarImage = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Image>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Image>
>(({ className, src, ...props }, ref) => {
  const warm = typeof src === "string" && isImagePreloaded(src);
  const [shown, setShown] = React.useState(warm);

  React.useEffect(() => {
    setShown(typeof src === "string" && isImagePreloaded(src));
    if (typeof src === "string") void preloadImage(src);
  }, [src]);

  return (
    <AvatarPrimitive.Image
      ref={ref}
      src={src}
      loading="eager"
      decoding="async"
      onLoadingStatusChange={(status) => {
        if (status === "loaded") setShown(true);
      }}
      className={cn(
        "aspect-square h-full w-full transition-opacity duration-300 ease-out will-change-[opacity]",
        shown ? "opacity-100" : "opacity-0",
        className,
      )}
      {...props}
    />
  );
});
AvatarImage.displayName = AvatarPrimitive.Image.displayName;



const AvatarFallback = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Fallback>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Fallback>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Fallback
    ref={ref}
    className={cn("flex h-full w-full items-center justify-center rounded-full bg-muted", className)}
    {...props}
  />
));
AvatarFallback.displayName = AvatarPrimitive.Fallback.displayName;

export { Avatar, AvatarImage, AvatarFallback };
