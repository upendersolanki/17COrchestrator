export default function HomePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Form 17C Upload</h1>
        <p className="text-gray-600 mb-6">
          Election monitoring image upload system
        </p>
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left">
          <p className="text-sm font-medium text-blue-900 mb-2">For Field Workers:</p>
          <p className="text-sm text-blue-800">
            Use the upload link provided via SMS to submit Form 17C Part I images.
          </p>
        </div>
      </div>
    </div>
  );
}
