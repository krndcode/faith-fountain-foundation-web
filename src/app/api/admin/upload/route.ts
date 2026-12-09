import { NextRequest, NextResponse } from "next/server";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getAdminUser } from "@/lib/api/admin";

export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;
const BUCKET = process.env.NEON_STORAGE_BUCKET || "faith-fountain-media";

export async function POST(request: NextRequest) {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 401 }
    );
  }

  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    return NextResponse.json(
      {
        error:
          "Neon Object Storage is not configured. Run `neon deploy` and `neon env pull`.",
      },
      { status: 503 }
    );
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No image file was uploaded." }, { status: 400 });
  }

  if (!file.type.startsWith("image/")) {
    return NextResponse.json(
      { error: "Please select an image file (JPG, PNG, WebP, or GIF)." },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image must be 5 MB or smaller." },
      { status: 400 }
    );
  }

  const extension =
    file.name
      .split(".")
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "jpg";
  const key = `public/stories/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${extension}`;

  const client = new S3Client({
    region: process.env.AWS_REGION || "eu-central-1",
    endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });

  try {
    await client.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: Buffer.from(await file.arrayBuffer()),
        ContentType: file.type || "application/octet-stream",
        CacheControl: "public, max-age=31536000, immutable",
      })
    );
  } catch (error) {
    console.error("Object storage upload failed:", error);
    return NextResponse.json(
      { error: "Could not upload the image. Please try again." },
      { status: 502 }
    );
  }

  return NextResponse.json({
    key,
    url: `${endpoint.replace(/\/$/, "")}/${BUCKET}/${key}`,
  });
}
