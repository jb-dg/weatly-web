export type ImagePickerAsset = {
  uri: string;
};

export enum UIImagePickerPreferredAssetRepresentationMode {
  Compatible = "compatible",
}

export async function requestMediaLibraryPermissionsAsync() {
  return { granted: true };
}

export async function launchImageLibraryAsync(_options?: Record<string, unknown>) {
  return new Promise<{ canceled: boolean; assets: ImagePickerAsset[] }>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.style.display = "none";

    input.addEventListener(
      "change",
      () => {
        const file = input.files?.[0];
        input.remove();

        if (!file) {
          resolve({ canceled: true, assets: [] });
          return;
        }

        resolve({
          canceled: false,
          assets: [{ uri: URL.createObjectURL(file) }],
        });
      },
      { once: true },
    );

    document.body.appendChild(input);
    input.click();
  });
}
