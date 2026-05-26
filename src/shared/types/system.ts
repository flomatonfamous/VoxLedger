export interface FileDialogOptions {
  title: string;
  openType: "file" | "directory";
  filters?: Array<{
    name: string;
    extensions: string[];
  }>;
}

export interface FileDialogResult {
  canceled: boolean;
  filePath?: string;
}
